import "server-only";
import { lireLignesEcartees } from "./lignes-ecartees";
import type { SupabaseClient } from "@supabase/supabase-js";
import { champsParEntete, type FicheImport } from "./excel";
import { normaliserNomPersonne } from "@/lib/metier/texte";
import { cleContenu, cleStable, statutDepuisTexte } from "@/lib/tableau/modele";

/** Champ de la fiche → colonne de l'Excel qui l'alimente (quand le nom diffère). */
const CHAMP_EXCEL: Record<string, string> = {
  telephone_e164: "telephone", telephone_brut: "telephone", disponible_le: "disponibilite", disponibilite_maj_le: "date_maj",
};

/** Champs de la fiche consultant tirés d'une ligne de fichier. */
export function valeursConsultant(f: FicheImport, maintenant: string): Record<string, unknown> {
  return {
    prenom: f.prenom || "—",
    nom: f.nom,
    trigramme: f.trigramme,
    email: f.email,
    telephone_e164: f.telephone_e164,
    telephone_brut: f.telephone_brut,
    intitule_poste: f.intitule_poste,
    disponibilite: f.disponibilite,
    disponible_le: f.disponible_le,
    // Date de mise à jour de l'Excel si elle existe (sert à l'alerte « disponibilité de plus de 3 mois »)
    disponibilite_maj_le: f.disponibilite || f.disponible_le ? (f.date_maj ?? maintenant) : null,
    localisation: f.localisation,
    notes: f.notes,
    statut: statutDepuisTexte(f.statut_texte),
    experience: f.experience,
    tjm_salaire: f.tjm_salaire,
    linkedin: f.linkedin,
    cv_lien: f.cv_lien,
    email_2: f.email_2,
    commentaire_email: f.commentaire_email,
  };
}

export interface BilanEcriture {
  crees: number;
  misAJour: number;
  alertes: number;
  erreurs: string[];
}

/**
 * Écrit les fiches dans la base (import ponctuel ou synchronisation de nuit avec « l'Excel fait foi »). Dédoublonnage avec l'existant : même ligne d'origine du fichier
 * (réimport du même fichier, y compris sans email ni téléphone), puis email, puis téléphone.
 * Un doublon met à jour les champs vides et garde l'historique ; un même nom avec des coordonnées
 * différentes crée une alerte « doublon possible ». Jamais de seconde fiche pour la même personne.
 */
export async function ecrireFiches(
  supabase: SupabaseClient,
  fiches: FicheImport[],
  utilisateurId: string | null,
  options: { excelFaitFoi?: boolean; entetes?: string[] } = {},
): Promise<BilanEcriture> {
  // Règle « la dernière modification gagne » (29/11/2026) : colonnes de l'Excel qui alimentent chaque champ de la fiche.
  const colonnesDuChamp = new Map<string, string[]>();
  if (options.entetes) for (const [entete, champ] of Object.entries(champsParEntete(options.entetes, options.entetes))) {
    colonnesDuChamp.set(champ, [...(colonnesDuChamp.get(champ) ?? []), entete]);
  }
  const bilan: BilanEcriture = { crees: 0, misAJour: 0, alertes: 0, erreurs: [] };
  const existants: { id: string; prenom: string; nom: string; email: string | null; telephone_e164: string | null; [k: string]: unknown }[] = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await supabase.from("consultants").select("*").range(debut, debut + 999);
    if (error) throw new Error(error.message);
    existants.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  // Cases en conflit (modifiées dans l'outil ET dans l'Excel) : jamais écrasées tant que l'équipe n'a pas choisi.
  let conflitsOuverts: { consultant_id: string; details: unknown }[] = [];
  if (options.excelFaitFoi && options.entetes) {
    const { data } = await supabase.from("alertes").select("consultant_id, details").eq("type", "conflit_excel").eq("statut", "ouverte");
    conflitsOuverts = (data ?? []) as typeof conflitsOuverts;
  }
  const enConflit = new Set((conflitsOuverts ?? []).map((a) => `${a.consultant_id}|${(a.details as { colonne?: string } | null)?.colonne ?? ""}`));
  const parEmail = new Map(existants.filter((e) => e.email).map((e) => [e.email!, e]));
  const parTel = new Map(existants.filter((e) => e.telephone_e164).map((e) => [e.telephone_e164!, e]));
  const parLigne = new Map<string, (typeof existants)[number]>();
  for (const e of existants) {
    for (const d of (e.donnees_excel as { ligne: number; valeurs: Record<string, string> }[] | undefined) ?? []) {
      parLigne.set(cleStable(d.ligne, d.valeurs), e);
    }
  }
  // Fiches de l'ATS ajoutées au fichier Excel par l'outil : retrouvées par prénom + nom + trigramme si elles n'ont ni email ni téléphone.
  // Replis pour les lignes sans email ni téléphone : ligne déplacée (même contenu), ou cellule modifiée (même numéro de ligne et même nom).
  const parContenu = new Map<string, (typeof existants)[number]>();
  const parLigneNom = new Map<string, (typeof existants)[number]>();
  for (const e of existants) {
    for (const d of (e.donnees_excel as { ligne: number; valeurs: Record<string, string> }[] | undefined) ?? []) {
      parContenu.set(cleContenu(d.valeurs), e);
      parLigneNom.set(`${d.ligne}|${normaliserNomPersonne(e.prenom, e.nom)}`, e);
    }
  }
  const parExport = new Map(existants.filter((e) => e.ajoute_excel_le).map((e) => [`${normaliserNomPersonne(e.prenom, e.nom)}|${e.trigramme}`, e]));
  const parNom = new Map<string, string[]>();
  for (const e of existants) {
    const n = normaliserNomPersonne(e.prenom, e.nom);
    parNom.set(n, [...(parNom.get(n) ?? []), e.id]);
  }

  const parId = new Map(existants.map((e) => [e.id, e]));
  // Synchronisation : ligne déplacée ET modifiée, sans email ni téléphone → la seule fiche de ce nom venant de l'Excel, si elle n'a pas d'autres coordonnées.
  const homonymeUnique = (f: FicheImport) => {
    if (!f.nom || f.email || f.telephone_e164) return null;
    const ids = parNom.get(normaliserNomPersonne(f.prenom, f.nom)) ?? [];
    const e = ids.length === 1 ? parId.get(ids[0]) : undefined;
    return e && e.source === "import_excel" && !e.email && !e.telephone_e164 ? e : null;
  };

  const maintenant = new Date().toISOString();
  // Lignes écartées de l'outil (décision 3B du 29/11/2026) : jamais recréées en fiche.
  const ecartees = await lireLignesEcartees(supabase);
  const aCreer: Record<string, unknown>[] = [];
  const alertes: Record<string, unknown>[] = [];

  for (const f of fiches) {
    const valeurs = valeursConsultant(f, maintenant);
    const existant =
      f.donnees_excel.map((d) => parLigne.get(cleStable(d.ligne, d.valeurs))).find(Boolean) ||
      (f.email && parEmail.get(f.email)) ||
      (f.telephone_e164 && parTel.get(f.telephone_e164)) ||
      f.donnees_excel.map((d) => parContenu.get(cleContenu(d.valeurs))).find(Boolean) ||
      f.donnees_excel.map((d) => parLigneNom.get(`${d.ligne}|${normaliserNomPersonne(f.prenom || "—", f.nom)}`)).find(Boolean) ||
      parExport.get(`${normaliserNomPersonne(f.prenom, f.nom)}|${f.trigramme}`) ||
      (options.excelFaitFoi ? homonymeUnique(f) : null) ||
      null;

    if (existant) {
      const modifications: Record<string, { avant: unknown; apres: unknown }> = {};
      const maj: Record<string, unknown> = {};
      // Copie de cette même ligne Excel lue la nuit précédente : une case que l'Excel n'a pas changée depuis ne remplace
      // jamais la fiche (la modification faite dans l'outil est gardée et recopiée dans l'Excel).
      const ligneExcel = f.donnees_excel[0];
      const precedente = ((existant.donnees_excel as { ligne: number; valeurs: Record<string, string> }[] | undefined) ?? []).find((d) => d.ligne === ligneExcel?.ligne);
      const excelAChange = (k: string) => {
        const toutes = [...(colonnesDuChamp.get(CHAMP_EXCEL[k] ?? k) ?? []), ...(k === "prenom" || k === "nom" ? colonnesDuChamp.get("nom_complet") ?? [] : [])];
        if (toutes.some((c) => enConflit.has(`${existant.id}|${c}`))) return false;
        if (!precedente || !ligneExcel || !colonnesDuChamp.size) return true;
        const cols = [...(colonnesDuChamp.get(CHAMP_EXCEL[k] ?? k) ?? []), ...(k === "prenom" || k === "nom" ? colonnesDuChamp.get("nom_complet") ?? [] : [])];
        return cols.some((c) => (precedente.valeurs[c] ?? "") !== (ligneExcel.valeurs[c] ?? ""));
      };
      for (const [k, v] of Object.entries(valeurs)) {
        if (v === null || v === "") continue;
        if (options.excelFaitFoi && !excelAChange(k)) continue;
        if (k === "statut" && !options.excelFaitFoi) continue;
        if (k === "disponibilite_maj_le") continue; // date technique : posée plus bas, seulement si la disponibilité change
        const vide = existant[k] === null || existant[k] === undefined || existant[k] === "";
        // Synchronisation pendant la transition : l'Excel fait foi, ses valeurs remplacent celles de la fiche.
        const remplace = options.excelFaitFoi && String(existant[k] ?? "") !== String(v);
        if (k === "email" && remplace && parEmail.get(String(v)) && parEmail.get(String(v))!.id !== existant.id) continue; // email déjà pris
        if (vide || remplace) {
          maj[k] = v;
          modifications[k] = { avant: existant[k] ?? null, apres: v };
        }
      }
      if ((maj.disponibilite !== undefined || maj.disponible_le !== undefined) && valeurs.disponibilite_maj_le) {
        maj.disponibilite_maj_le = valeurs.disponibilite_maj_le;
      }
      // Les lignes Excel d'origine sont toujours ajoutées (jamais de doublon de ligne en cas de réimport).
      // Une seule copie par ligne Excel (29/11/2026) : la ligne est remplacée seulement si son contenu a vraiment changé
      // (comparaison indépendante de l'ordre des colonnes). Avant, une nouvelle copie était ajoutée chaque nuit (jusqu'à 35
      // copies par fiche) et toutes les fiches passaient pour « modifiées », ce qui relançait des calculs inutiles.
      const parLigneExistante = new Map(((existant.donnees_excel as { ligne: number; valeurs: Record<string, string> }[] | undefined) ?? []).map((d) => [d.ligne, d]));
      let lignesChangees = false;
      for (const d of f.donnees_excel) {
        const avant = parLigneExistante.get(d.ligne);
        if (avant && memeLigne(avant.valeurs, d.valeurs)) continue;
        parLigneExistante.set(d.ligne, d);
        lignesChangees = true;
      }
      const copiesEnTrop = ((existant.donnees_excel as unknown[] | undefined) ?? []).length > parLigneExistante.size;
      if (lignesChangees || copiesEnTrop) maj.donnees_excel = [...parLigneExistante.values()];
      if (Object.keys(maj).length) {
        const { error } = await supabase.from("consultants").update(maj).eq("id", existant.id);
        if (error) bilan.erreurs.push(`Ligne ${f.ligne} : ${error.message}`);
        else {
          // Historique seulement pour une vraie modification (pas pour le seul ajout de la ligne d'origine).
          if (Object.keys(modifications).length) {
            bilan.misAJour++;
            await supabase.from("consultants_historique").insert({
              consultant_id: existant.id, source: options.excelFaitFoi ? "synchro_excel" : "import_excel", modifications, par: utilisateurId,
            });
          }
        }
      }
      continue;
    }

    if (f.donnees_excel.some((d) => ecartees.has(cleContenu(d.valeurs)))) continue;
    const homonymes = f.nom ? parNom.get(normaliserNomPersonne(f.prenom, f.nom)) : undefined;
    aCreer.push({ ...valeurs, donnees_excel: f.donnees_excel, source: "import_excel", _ligne: f.ligne, _homonymes: homonymes ?? null });
  }

  for (let i = 0; i < aCreer.length; i += 500) {
    const lot = aCreer.slice(i, i + 500);
    const { data, error } = await supabase
      .from("consultants")
      .insert(lot.map(({ _ligne, _homonymes, ...v }) => (void _ligne, void _homonymes, v)))
      .select("id");
    if (error) {
      bilan.erreurs.push(`Lot à partir de la ligne ${lot[0]._ligne} : ${error.message}`);
      continue;
    }
    bilan.crees += data.length;
    data.forEach((cree, j) => {
      const source = lot[j];
      if (source._homonymes) {
        alertes.push({ type: "doublon_possible", consultant_id: cree.id, details: { ligne_excel: source._ligne, fiches_existantes: source._homonymes } });
      }
      if (!source.nom) {
        alertes.push({ type: "nom_manquant", consultant_id: cree.id, details: { ligne_excel: source._ligne } });
      }
      if (source.telephone_brut) {
        alertes.push({ type: "telephone_invalide", consultant_id: cree.id, details: { ligne_excel: source._ligne, valeur: source.telephone_brut } });
      }
    });
  }

  for (let i = 0; i < alertes.length; i += 500) {
    const { error } = await supabase.from("alertes").insert(alertes.slice(i, i + 500));
    if (!error) bilan.alertes += Math.min(500, alertes.length - i);
  }
  return bilan;
}

/** Même contenu de ligne Excel, quel que soit l'ordre des colonnes (cases vides ignorées). */
export function memeLigne(a: Record<string, string> | undefined, b: Record<string, string> | undefined): boolean {
  const norme = (v: Record<string, string> | undefined) => JSON.stringify(Object.entries(v ?? {}).filter(([, x]) => x !== "" && x != null).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));
  return norme(a) === norme(b);
}
