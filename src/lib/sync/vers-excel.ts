import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { graphEnvoyer, graphGet, SHAREPOINT, trouverBibliotheque } from "@/lib/sharepoint";
import { champsParEntete } from "@/lib/import/excel";
import { normaliserNomPersonne } from "@/lib/metier/texte";
import { lignesHorsExcel, type FicheHorsExcel } from "@/lib/tableau/hors-excel";
import { REGLAGE_COLONNES_AJOUTEES } from "@/lib/import/annexe";

export interface BilanVersExcel {
  ajoutees: number;
  premiereLigne?: number;
}

/** Lettre de colonne Excel : 1 → A, 15 → O, 27 → AA. */
export function lettreColonne(n: number): string {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}

/** Onglet principal du fichier de suivi (1er onglet) : adresse Graph, en-têtes et dernière ligne utilisée. */
async function ongletPrincipal() {
  const driveId = await trouverBibliotheque();
  const chemin = SHAREPOINT.fichierSuivi.split("/").map(encodeURIComponent).join("/");
  const item = await graphGet<{ id: string }>(`drives/${driveId}/root:/${chemin}?$select=id`);
  const base = `drives/${driveId}/items/${item.id}/workbook`;
  const feuilles = await graphGet<{ value: { name: string; position: number }[] }>(`${base}/worksheets?$select=name,position`);
  const f = `${base}/worksheets/${encodeURIComponent(feuilles.value.sort((a, b) => a.position - b.position)[0].name)}`;
  const { address, values } = await graphGet<{ address: string; values: unknown[][] }>(`${f}/usedRange(valuesOnly=true)?$select=address,values`);
  return { f, values, entetes: (values[0] ?? []).map((v) => String(v ?? "")), derniere: Number(/(\d+)$/.exec(address)?.[1] ?? values.length) };
}

/**
 * Colonnes ajoutées à la base lors d'un import de fichier : créées en fin de 1re ligne du fichier de suivi si elles n'y sont pas
 * (sinon la relecture de nuit les ferait disparaître du tableau). Seul l'en-tête est écrit ; rien n'est modifié.
 */
async function assurerColonnes(supabase: SupabaseClient, f: string, entetes: string[]): Promise<string[]> {
  const { data } = await supabase.from("reglages").select("valeur").eq("cle", REGLAGE_COLONNES_AJOUTEES).maybeSingle();
  const voulues = Array.isArray(data?.valeur) ? (data!.valeur as string[]) : [];
  const manquantes = voulues.filter((c) => !entetes.includes(c));
  if (!manquantes.length) return entetes;
  const debut = entetes.length + 1;
  await graphEnvoyer("PATCH", `${f}/range(address='${lettreColonne(debut)}1:${lettreColonne(debut + manquantes.length - 1)}1')`, { values: [manquantes] });
  return [...entetes, ...manquantes];
}

/** Synchronisation de nuit : crée dans le fichier de suivi les colonnes ajoutées par import (s'il y en a). */
export async function colonnesAjouteesDansExcel(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase.from("reglages").select("valeur").eq("cle", REGLAGE_COLONNES_AJOUTEES).maybeSingle();
  if (!Array.isArray(data?.valeur) || !data.valeur.length) return 0;
  const o = await ongletPrincipal();
  return (await assurerColonnes(supabase, o.f, o.entetes)).length - o.entetes.length;
}

/**
 * Synchronisation ATS → Excel : ajoute à la fin de l'onglet principal du fichier de suivi les fiches créées
 * hors Excel (candidatures email, CV SharePoint, saisie à la main) qui n'y sont pas encore.
 * Seules des lignes sont AJOUTÉES : rien n'est modifié ni supprimé dans le fichier. Chaque fiche n'est ajoutée qu'une fois.
 * La lecture de l'Excel qui suit relie ensuite ces lignes à leur fiche (email, téléphone, ou prénom + nom + trigramme).
 */
export async function ajouterFichesAuFichierExcel(supabase: SupabaseClient): Promise<BilanVersExcel> {
  const { data: fiches } = await supabase.from("consultants").select("*")
    .neq("source", "import_excel").is("ajoute_excel_le", null).neq("statut", "inactif").order("created_at");
  const { data: relies } = await supabase.from("tableau_lignes").select("consultant_id").in("consultant_id", (fiches ?? []).map((f) => f.id));
  const dejaDansExcel = new Set((relies ?? []).map((r) => r.consultant_id));
  const aAjouter = (fiches ?? []).filter((f) => !dejaDansExcel.has(f.id)) as (FicheHorsExcel & { id: string })[];
  if (!aAjouter.length) return { ajoutees: 0 };

  const o = await ongletPrincipal();
  const f = o.f;
  const derniere = o.derniere;
  const entetes = await assurerColonnes(supabase, f, o.entetes);
  const colonnes = entetes.length;

  // Toutes les valeurs sont écrites en texte (le zéro des téléphones est conservé).
  const lignes = lignesHorsExcel(aAjouter, entetes, 0);
  const valeurs = lignes.map((l) => entetes.map((e) => l.valeurs[e] ?? ""));
  const premiere = derniere + 1;
  const plage = `A${premiere}:${lettreColonne(colonnes)}${premiere + valeurs.length - 1}`;
  await graphEnvoyer("PATCH", `${f}/range(address='${plage}')`, { values: valeurs, numberFormat: valeurs.map((r) => r.map(() => "@")) });

  const maintenant = new Date().toISOString();
  for (const [i, fiche] of aAjouter.entries()) {
    const ecrites = Object.fromEntries(Object.entries(lignes[i].valeurs).filter(([e]) => entetes.includes(e)));
    await supabase.from("consultants").update({ ajoute_excel_le: maintenant, donnees_excel: [{ ligne: premiere + i, valeurs: ecrites }] }).eq("id", fiche.id);
  }
  return { ajoutees: aAjouter.length, premiereLigne: premiere };
}

/**
 * Recopie dans le fichier Excel les valeurs modifiées dans l'ATS (sinon la relecture de l'Excel, qui fait foi pendant la transition,
 * remettrait l'ancienne valeur) :
 * - disponibilité mise à jour par une réponse à la relance (la case est remplacée) ;
 * - cases remplies par un import de fichier (« cellules ») : écrites SEULEMENT si la case de l'Excel est vide.
 * La ligne de la personne est retrouvée par email, sinon prénom + nom unique.
 */
export async function recopierDisponibilitesDansExcel(
  supabase: SupabaseClient, budgetMs = 90_000,
): Promise<{ recopiees: number; introuvables: number; restantes: number }> {
  const debut = Date.now();
  const { data: fiches } = await supabase.from("consultants").select("id, prenom, nom, email, excel_maj_en_attente, donnees_excel").not("excel_maj_en_attente", "is", null);
  if (!fiches?.length) return { recopiees: 0, introuvables: 0, restantes: 0 };

  const o = await ongletPrincipal();
  const { f, values } = o;
  const entetes = await assurerColonnes(supabase, f, o.entetes);
  const champs = champsParEntete(entetes, entetes);
  const col = (c: string) => entetes.findIndex((e) => champs[e] === c);
  const [cDispo, cEmail, cPrenom, cNom] = [col("disponibilite"), col("email"), col("prenom"), col("nom")];

  const cle = (p: unknown, n: unknown) => normaliserNomPersonne(String(p ?? ""), String(n ?? ""));
  const parEmail = new Map<string, number>(), parNom = new Map<string, number[]>();
  values.forEach((l, i) => {
    if (i === 0) return;
    const e = cEmail >= 0 ? String(l[cEmail] ?? "").trim().toLowerCase() : "";
    if (e) parEmail.set(e, i + 1);
    if (cNom >= 0) { const k = cle(cPrenom >= 0 ? l[cPrenom] : "", l[cNom]); parNom.set(k, [...(parNom.get(k) ?? []), i + 1]); }
  });

  // Une ligne = un appel Microsoft : au-delà du budget, le reste attend la nuit suivante
  // (sinon la tâche dépasse 5 minutes et la relecture de l'Excel n'a jamais lieu).
  let recopiees = 0, introuvables = 0, restantes = 0;
  const conflits: Record<string, unknown>[] = [];
  for (const fiche of fiches) {
    if (Date.now() - debut > budgetMs) { restantes++; continue; }
    const attente = fiche.excel_maj_en_attente as { disponibilite?: string; cellules?: Record<string, string>; ecraser?: string[] };
    // Cases modifiées dans l'outil (fiche ou tableau) : elles REMPLACENT la valeur de l'Excel (décision du 17/11/2026).
    const ecraser = new Set(attente.ecraser ?? []);
    const homonymes = parNom.get(cle(fiche.prenom, fiche.nom)) ?? [];
    const ligne = (fiche.email && parEmail.get(fiche.email)) || (homonymes.length === 1 ? homonymes[0] : null);
    if (!ligne) { introuvables++; continue; }
    // Toutes les cases de la ligne en UNE demande à Microsoft (au lieu d'une par case) : les cases à ne pas toucher
    // sont envoyées vides (« null »), ce que l'Excel ignore.
    const aEcrire = new Map<number, string>();
    // Copie de cette ligne lue la nuit précédente : sert à voir si l'Excel a, lui aussi, changé la case (29/11/2026).
    const precedente = ((fiche.donnees_excel as { ligne: number; valeurs: Record<string, string> }[] | null) ?? []).find((d) => d.ligne === ligne);
    if (attente.disponibilite && cDispo >= 0) aEcrire.set(cDispo, attente.disponibilite);
    for (const [entete, v] of Object.entries(attente.cellules ?? {})) {
      const c = entetes.indexOf(entete);
      if (c < 0) continue;
      const actuelle = values[ligne - 1]?.[c];
      if (ecraser.has(entete)) {
        if (String(actuelle ?? "") === v) continue; // déjà à jour
        // Règle « la dernière modification gagne » : la case a aussi changé dans l'Excel depuis la nuit précédente (et
        // autrement) → rien n'est écrasé, une alerte propose de garder l'une ou l'autre valeur. Les dates (nombres dans
        // l'Excel) gardent l'ancien fonctionnement.
        const excelTexte = String(actuelle ?? "").trim();
        if (precedente && typeof actuelle !== "number" && excelTexte !== (precedente.valeurs[entete] ?? "") && excelTexte !== v) {
          conflits.push({ consultant_id: fiche.id, type: "conflit_excel", details: { motif: `« ${entete} » modifié dans l'outil et dans l'Excel`, colonne: entete, champ: champs[entete] ?? null, outil: v, excel: excelTexte, ligne_excel: ligne } });
          continue;
        }
      } else {
        // Cases remplies par un import de fichier : jamais d'écrasement.
        if (!v) continue;
        if (actuelle !== null && actuelle !== undefined && String(actuelle).trim() !== "") continue;
      }
      aEcrire.set(c, v);
    }
    if (aEcrire.size) {
      const premiere = Math.min(...aEcrire.keys()), derniere = Math.max(...aEcrire.keys());
      const colonnes = Array.from({ length: derniere - premiere + 1 }, (_, i) => premiere + i);
      await graphEnvoyer("PATCH", `${f}/range(address='${lettreColonne(premiere + 1)}${ligne}:${lettreColonne(derniere + 1)}${ligne}')`, {
        values: [colonnes.map((c) => (aEcrire.has(c) ? aEcrire.get(c)! : null))],
        numberFormat: [colonnes.map((c) => (aEcrire.has(c) ? "@" : null))],
      });
    }
    await supabase.from("consultants").update({ excel_maj_en_attente: null }).eq("id", fiche.id);
    recopiees++;
  }
  if (conflits.length) await supabase.from("alertes").insert(conflits);
  return { recopiees, introuvables, restantes };
}

/**
 * Fusion de deux lignes du fichier de suivi (même personne en double) : la ligne gardée reçoit les valeurs choisies,
 * l'autre est VIDÉE (pas supprimée : les numéros de ligne ne bougent pas ; la relecture de nuit l'ignore ensuite).
 * Chaque ligne est retrouvée dans l'Excel par son contenu (email, nom, prénom, téléphone, puis le plus de cases identiques).
 */
export async function fusionnerLignesDansExcel(
  garde: Record<string, string>, videe: Record<string, string>, finales: Record<string, string>,
): Promise<{ ok: boolean; message: string }> {
  const { f, values, entetes } = await ongletPrincipal();
  const norm = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const chiffres = (v: unknown) => String(v ?? "").replace(/\D/g, "").replace(/^0/, "").slice(-9);
  const score = (ligne: unknown[], valeurs: Record<string, string>) => {
    let s = 0;
    entetes.forEach((e, c) => {
      const v = valeurs[e];
      if (!v) return;
      if (norm(ligne[c]) === norm(v) || (chiffres(v).length >= 9 && chiffres(ligne[c]) === chiffres(v))) s++;
    });
    return s;
  };
  const meilleure = (valeurs: Record<string, string>, sauf?: number) => {
    let best = -1, bestScore = 0;
    values.forEach((l, i) => { if (i === 0 || i === sauf) return; const s = score(l, valeurs); if (s > bestScore) { best = i; bestScore = s; } });
    const nonVides = Object.values(valeurs).filter(Boolean).length;
    return bestScore >= Math.max(3, Math.ceil(nonVides * 0.6)) ? best : -1;
  };
  const iGarde = meilleure(garde);
  const iVidee = iGarde >= 0 ? meilleure(videe, iGarde) : -1;
  if (iGarde < 0 || iVidee < 0) return { ok: false, message: "lignes non retrouvées dans l'onglet principal de l'Excel : à corriger à la main dans le fichier" };
  const derniere = lettreColonne(entetes.length);
  await graphEnvoyer("PATCH", `${f}/range(address='A${iGarde + 1}:${derniere}${iGarde + 1}')`, {
    values: [entetes.map((e) => (e in finales ? finales[e] : null))],
    numberFormat: [entetes.map((e) => (e in finales ? "@" : null))],
  });
  await graphEnvoyer("PATCH", `${f}/range(address='A${iVidee + 1}:${derniere}${iVidee + 1}')`, { values: [entetes.map(() => "")] });
  return { ok: true, message: `Excel : ligne ${iGarde + 1} mise à jour, ligne ${iVidee + 1} vidée` };
}
