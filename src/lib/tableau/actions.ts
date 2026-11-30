"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { invaliderTableau } from "@/lib/tableau/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { exigerUtilisateur } from "@/lib/acces";
import { champsParEntete } from "@/lib/import/excel";
import { majFicheDepuisCellule } from "./modele";
import { PREFIXE_HORS_EXCEL } from "./hors-excel";

export interface ResultatModification {
  ok: boolean;
  message: string;
  lignes?: number;
}

const CHAMPS_UNIQUES = new Set(["email"]);

/**
 * Modifie la colonne `colonne` des lignes `ids` (une cellule ou un traitement en masse).
 * - Lignes de l'Excel : la copie de l'Excel est modifiée, et la fiche reliée aussi (avec historique).
 * - Fiches ajoutées hors Excel (id « fiche:… ») : la modification va directement dans la fiche
 *   (champ dédié, ou « colonnes_tableau » pour une colonne sans champ dédié).
 */
export async function modifierCellules(ids: string[], colonne: string, valeur: string): Promise<ResultatModification> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  if (!ids.length) return { ok: false, message: "Aucune ligne sélectionnée." };
  if (ids.length > 5000) return { ok: false, message: "Trop de lignes à la fois (5 000 maximum)." };

  const idsTableau = ids.filter((id) => !id.startsWith(PREFIXE_HORS_EXCEL));
  const fichesHorsExcel = ids.filter((id) => id.startsWith(PREFIXE_HORS_EXCEL)).map((id) => id.slice(PREFIXE_HORS_EXCEL.length));

  const { data: onglet } = await supabase.from("tableau_onglets").select("entetes").eq("principal", true).maybeSingle();
  if (!onglet) return { ok: false, message: "Tableau introuvable." };
  if (!onglet.entetes.includes(colonne)) return { ok: false, message: "Colonne inconnue." };

  const champ = champsParEntete(onglet.entetes, onglet.entetes)[colonne];
  const maj = champ ? majFicheDepuisCellule(champ, valeur) : null;
  if (champ === "nom" && !valeur.trim()) return { ok: false, message: "Le nom ne peut pas être vide." };
  if (champ && CHAMPS_UNIQUES.has(champ) && ids.length > 1 && valeur.trim()) {
    return { ok: false, message: "Un même email ne peut pas être donné à plusieurs personnes." };
  }

  // 1. Lignes de l'Excel : copie de l'Excel, puis fiches reliées.
  const consultants: string[] = [];
  if (idsTableau.length) {
    const { error } = await supabase.rpc("tableau_modifier", { p_ids: idsTableau, p_colonne: colonne, p_valeur: valeur });
    if (error) return { ok: false, message: `Modification impossible : ${error.message}` };
    if (maj) {
      for (let i = 0; i < idsTableau.length; i += 200) {
        const { data } = await supabase.from("tableau_lignes").select("consultant_id").in("id", idsTableau.slice(i, i + 200)).not("consultant_id", "is", null);
        consultants.push(...(data ?? []).map((d) => d.consultant_id as string));
      }
    }
  }

  // 2. Fiches hors Excel : champ dédié de la fiche, sinon colonne libre.
  if (fichesHorsExcel.length) {
    if (maj) consultants.push(...fichesHorsExcel);
    else {
      const { data: fiches } = await supabase.from("consultants").select("id, colonnes_tableau").in("id", fichesHorsExcel);
      for (const f of fiches ?? []) {
        const colonnes = { ...((f.colonnes_tableau as Record<string, string>) ?? {}) };
        if (valeur.trim()) colonnes[colonne] = valeur.trim(); else delete colonnes[colonne];
        await supabase.from("consultants").update({ colonnes_tableau: colonnes }).eq("id", f.id);
      }
    }
  }

  // Excel d'origine : la case modifiée est écrite cette nuit (elle remplace la valeur de l'Excel), pour chaque fiche liée.
  if (consultants.length) {
    const { clientSupabaseAdmin } = await import("@/lib/supabase/admin");
    const { noterPourExcel } = await import("@/lib/consultants/propagation");
    const admin = clientSupabaseAdmin();
    for (const c of consultants) await noterPourExcel(admin, c, { [colonne]: valeur.trim() });
  }

  if (maj && consultants.length) {
    const erreur = await mettreAJourFiches(supabase, consultants, maj, colonne, utilisateur.id);
    if (erreur) return { ok: false, message: idsTableau.length ? `Tableau modifié, mais fiche non mise à jour : ${erreur}.` : `Fiche non mise à jour : ${erreur}.` };
  }

  // Vitesse (30/11/2026) : seules les lignes des fiches modifiées sont recalculées (avant : toute la liste, 15 à 20 s de
  // travail pour la base à chaque case modifiée). Lignes sans fiche reliée : recalcul complet, comme avant.
  if (consultants.length && consultants.length === ids.length) invaliderTableau(consultants); else invaliderTableau();

  revalidatePath("/consultants");
  return { ok: true, message: `${ids.length} ligne(s) modifiée(s).`, lignes: ids.length };
}

/** Met à jour les fiches, avec historique et journal d'accès. Renvoie un message d'erreur ou null. */
async function mettreAJourFiches(
  supabase: SupabaseClient,
  consultants: string[],
  maj: Record<string, unknown>,
  colonne: string,
  utilisateurId: string,
): Promise<string | null> {
  const champsMaj = Object.keys(maj);
  for (let i = 0; i < consultants.length; i += 200) {
    const lot = consultants.slice(i, i + 200);
    const { data: avant } = await supabase.from("consultants").select(["id", ...champsMaj].join(", ")).in("id", lot);
    const { error } = await supabase.from("consultants").update(maj).in("id", lot);
    if (error) return /consultants_email_unique/.test(error.message) ? "cet email est déjà utilisé par une autre fiche" : error.message;
    const historique = ((avant ?? []) as unknown as Record<string, unknown>[]).map((a) => ({
      consultant_id: a.id,
      source: "tableau_suivi",
      par: utilisateurId,
      modifications: Object.fromEntries(champsMaj.map((k) => [k, { avant: a[k] ?? null, apres: maj[k] }])),
    }));
    if (historique.length) await supabase.from("consultants_historique").insert(historique);
    await supabase.from("journal_acces").insert(
      lot.map((id) => ({ utilisateur_id: utilisateurId, action: "modification", consultant_id: id, details: { tableau: colonne } })),
    );
  }
  return null;
}

/**
 * Fusion de deux lignes du tableau (administrateurs) : n'importe quelles lignes, y compris deux lignes de l'Excel déjà
 * reliées à la même fiche. La ligne gardée prend les valeurs choisies ; l'autre est retirée du tableau et vidée dans l'Excel.
 * La fiche reliée est mise à jour pour les colonnes qui ont un champ dédié.
 */
export async function fusionnerLignes(formData: FormData) {
  const { exigerAdmin } = await import("@/lib/acces-admin");
  const { utilisateur, supabase } = await exigerAdmin();
  const gardeId = String(formData.get("garde")), videeId = String(formData.get("videe"));
  const { data: lignes } = await supabase.from("tableau_lignes").select("id, onglet_id, consultant_id, valeurs").in("id", [gardeId, videeId]);
  const garde = lignes?.find((l) => l.id === gardeId), videe = lignes?.find((l) => l.id === videeId);
  if (!garde || !videe) redirect("/consultants");
  const finales: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (k.startsWith("final:")) finales[k.slice(6)] = String(v).trim();
  const valeurs = Object.fromEntries(Object.entries(finales).filter(([, v]) => v));
  const avantGarde = garde!.valeurs as Record<string, string>, avantVidee = videe!.valeurs as Record<string, string>;

  // Excel d'origine d'abord (sinon la relecture de nuit ramènerait la ligne retirée).
  const { fusionnerLignesDansExcel } = await import("@/lib/sync/vers-excel");
  const excel = await fusionnerLignesDansExcel(avantGarde, avantVidee, finales).catch((e) => ({ ok: false, message: `Excel non modifié : ${(e as Error).message.slice(0, 120)}` }));

  await supabase.from("tableau_lignes").update({ valeurs }).eq("id", gardeId);
  await supabase.from("tableau_lignes").delete().eq("id", videeId);
  // Fiche reliée : colonnes avec un champ dédié recopiées sur la fiche.
  const { data: onglet } = await supabase.from("tableau_onglets").select("entetes").eq("id", garde!.onglet_id).maybeSingle();
  const champs = champsParEntete((onglet?.entetes as string[]) ?? [], (onglet?.entetes as string[]) ?? []);
  const consultant = garde!.consultant_id ?? videe!.consultant_id;
  if (consultant) {
    const maj: Record<string, unknown> = {};
    for (const [entete, v] of Object.entries(finales)) {
      const champ = champs[entete];
      if (champ && v !== (avantGarde[entete] ?? "")) Object.assign(maj, majFicheDepuisCellule(champ, v) ?? {});
    }
    if (Object.keys(maj).length) await supabase.from("consultants").update(maj).eq("id", consultant);
    if (!garde!.consultant_id) await supabase.from("tableau_lignes").update({ consultant_id: consultant }).eq("id", gardeId);
  }
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", consultant_id: consultant, details: { fusion_lignes: { garde: gardeId, videe: videeId }, excel: excel.message } });
  invaliderTableau();
  revalidatePath("/consultants");
  redirect(`/consultants?fusion=${encodeURIComponent(excel.ok ? "Lignes fusionnées." : `Lignes fusionnées dans l'outil ; ${excel.message}.`)}`);
}
