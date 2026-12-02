import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NoteCriteres } from "@/lib/ai";
import { chargerCandidats, estPertinent, noteAffichee, type DetailIA, type LigneClassement } from "./classement";
import { texteMissionIA } from "./mission";

/**
 * Notes du matching v5 (table notes_v3, étape « cv » : le nom date de la v3, le contenu sert à la v5) : une note par mission et
 * par texte de CV, gardée tant que ni la mission ni le CV ne changent (jamais repayée), et rangement des profils notés.
 */

export type Note = { note: number; raison: string; detail: DetailIA };
export const empreinte = (...parties: string[]) => createHash("md5").update(parties.join("|")).digest("hex");

/** Texte envoyé à l'IA : la fiche de poste (sans TJM) et la liste des critères à évaluer, dans l'ordre. */
export async function texteMissionCriteres(supabase: SupabaseClient, missionId: string): Promise<string> {
  const [mission, { data: ex }] = await Promise.all([
    texteMissionIA(supabase, missionId),
    supabase.from("exigences_v3").select("type, ordre, libelle, poids").eq("mission_id", missionId).order("ordre"),
  ]);
  const criteres = (ex ?? []).map((e, i) => `${i + 1}. ${e.type === "metier" ? `Métier : ${e.libelle}` : e.libelle} (${e.type === "metier" || Number(e.poids) >= 2 ? "obligatoire" : "souhaité"})`);
  return `${mission}\n\nCRITÈRES À ÉVALUER, DANS CET ORDRE :\n${criteres.join("\n")}`;
}

export function detailDepuis(n: NoteCriteres["notes"][number]): DetailIA {
  return {
    recapitulatif: n.raison.slice(0, 600),
    analyse: n.criteres.slice(0, 10).map((c) => ({ exigence: c.critere.slice(0, 120), atteint: c.niveau === "atteint", niveau: c.niveau, explication: c.preuve.slice(0, 300) })),
  };
}

/** Lignes d'affichage des profils notés. */
export async function lignesDepuisNotes(supabase: SupabaseClient, notes: Map<string, Note>, similarites: Map<string, number>): Promise<LigneClassement[]> {
  const ids = [...notes.keys()];
  if (!ids.length) return [];
  const fiches = await chargerCandidats(supabase, ids);
  const lignes: LigneClassement[] = fiches.map((c) => {
    const n = notes.get(c.consultant_id)!;
    return {
      consultant_id: c.consultant_id, prenom: c.prenom, nom: c.nom, trigramme: c.trigramme, telephone_e164: c.telephone_e164, email: c.email,
      intitule_poste: c.intitule_poste, disponibilite: c.disponibilite, disponible_le: c.disponible_le, pdf_anonyme_url: c.pdf_anonyme_url,
      word_url: c.word_url?.includes("sharepoint.com") ? c.word_url : null,
      annees_experience: c.annees_experience === null ? null : Number(c.annees_experience),
      resultat: { score: n.note, elimine: false, motifsElimination: [], raisons: [], alertes: [] },
      avisIA: { verdict: n.note >= 60 ? "pertinent" : n.note >= 40 ? "a_etudier" : "hors_sujet", raison: n.raison, note: n.note, detail: n.detail },
      similarite: similarites.get(c.consultant_id) ?? null, eligible: true,
    };
  });
  // CV Word rangé dans SharePoint pour les cartes affichées.
  const sansWord = lignes.filter((x) => !x.word_url).map((x) => x.consultant_id);
  if (sansWord.length) {
    const { data: docs } = await supabase.from("documents").select("consultant_id, url_web").in("consultant_id", sansWord).eq("type", "word_nominatif")
      .eq("supprime_sharepoint", false).ilike("url_web", "%sharepoint.com%").order("modifie_sharepoint_le", { ascending: false, nullsFirst: false });
    const par = new Map<string, string>();
    for (const d of docs ?? []) if (!par.has(d.consultant_id)) par.set(d.consultant_id, d.url_web);
    for (const x of lignes) x.word_url ??= par.get(x.consultant_id) ?? null;
  }
  return lignes;
}

const tri = (a: LigneClassement, b: LigneClassement) => (b.avisIA?.note ?? -1) - (a.avisIA?.note ?? -1) || (b.similarite ?? 0) - (a.similarite ?? 0);

/** Ce qui est rangé dans classements_mission pour une liste de profils notés. */
export function rangement(lignes: LigneClassement[]) {
  const top = [...lignes].sort(tri);
  return {
    total: top.length, pertinents: top.filter(estPertinent).length, eligibles: null, top,
    ordre: top.map((l) => [l.consultant_id, Math.round(noteAffichee(l)), 1]),
    scores: Object.fromEntries(top.map((l) => [l.consultant_id, [noteAffichee(l), false]])),
  };
}
