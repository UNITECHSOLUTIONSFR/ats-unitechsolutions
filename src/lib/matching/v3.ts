import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { motifSynonyme } from "./criteres";
import { empreintes, voyageConfigure } from "./empreintes";
import { chargerCandidats, type DetailIA, type LigneClassement } from "./classement";
import { contexteMission, noterV3, periode, SEUILS_V3, type LigneV3, type SeuilsV3 } from "./v3-calcul";

/**
 * Matching v3 (23/11/2026) — « la base note tout, avec preuves ».
 * 1. Chaque CV est découpé UNE fois en expériences par l'IA (lot de nuit, moitié prix) : rôle, métier, dates, technologies.
 * 2. Chaque expérience a son empreinte de sens (Voyage AI, gratuit dans le quota).
 * 3. Pour une mission : son métier et ses exigences (déjà lus par l'IA à l'arrivée de la carte) reçoivent leur empreinte ;
 *    la base note TOUS les CV découpés (classement_v3) : même métier d'abord, puis chaque exigence avec l'expérience qui la prouve.
 * Aucune relecture payante des CV par mission. L'analyse approfondie par l'IA reste sur clic.
 */
export const VERSION_DECOUPAGE = "experiences-v1";
export const VERSION_MOTEUR_V3 = "2026-11-23.2-v3-ia";

export async function matchingV3Actif(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.from("reglages").select("valeur").eq("cle", "matching_v3").maybeSingle();
  return data?.valeur === true || data?.valeur === "true";
}

async function seuils(supabase: SupabaseClient): Promise<SeuilsV3> {
  const { data } = await supabase.from("reglages").select("valeur").eq("cle", "matching_v3_seuils").maybeSingle();
  return { ...SEUILS_V3, ...((data?.valeur ?? {}) as Partial<SeuilsV3>) };
}

// ---------------------------------------------------------------------------------------------------------------------
// 1. Découpage des CV (lot de nuit)
// ---------------------------------------------------------------------------------------------------------------------

export async function textesDossiers(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const res = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const lot = ids.slice(i, i + 200);
    const [{ data: ds }, { data: xs }] = await Promise.all([
      supabase.from("dossiers_cv").select("consultant_id, metier_principal, metiers, annees_total").in("consultant_id", lot),
      supabase.from("experiences_cv").select("consultant_id, ordre, role, metier, entreprise, debut, fin, duree_mois, technologies, responsabilites").in("consultant_id", lot).order("ordre"),
    ]);
    const parC = new Map<string, NonNullable<typeof xs>>();
    for (const x of xs ?? []) parC.set(x.consultant_id, [...(parC.get(x.consultant_id) ?? []), x]);
    for (const d of ds ?? []) {
      const exps = (parC.get(d.consultant_id) ?? []).slice(0, 8).map((x) => `- ${x.role}${x.metier ? ` [${x.metier}]` : ""}${x.entreprise ? ` chez ${x.entreprise}` : ""}${periode(x.debut, x.fin) ? `, ${periode(x.debut, x.fin)}` : ""}${x.duree_mois ? ` (${x.duree_mois} mois)` : ""} : ${String(x.responsabilites ?? "").slice(0, 280)}${(x.technologies ?? []).length ? ` Technos : ${(x.technologies as string[]).slice(0, 10).join(", ")}.` : ""}`);
      res.set(d.consultant_id, `Métier : ${d.metier_principal ?? "inconnu"}${(d.metiers ?? []).length ? ` (métiers exercés : ${(d.metiers as string[]).join(", ")})` : ""}${d.annees_total != null ? ` · ${Math.round(Number(d.annees_total))} an(s) d'expérience` : ""}\n${exps.join("\n")}`.slice(0, 2600));
    }
  }
  return res;
}

/** Texte de la mission lu par l'IA (sans TJM). */
export async function texteMissionIA(supabase: SupabaseClient, missionId: string): Promise<string> {
  const { data: m } = await supabase.from("missions").select("intitule, client, texte_besoin").eq("id", missionId).maybeSingle();
  return `MISSION : ${m?.intitule ?? ""}${m?.client ? ` — ${m.client}` : ""}\n${String(m?.texte_besoin ?? "").replace(/(tjm|taux journalier|tarif)[^\n]*/gi, "").slice(0, 6000)}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// 2. Mission : métier et exigences avec leur empreinte (sans nouvel appel à l'IA payante)
// ---------------------------------------------------------------------------------------------------------------------

interface ElementMission { type: "metier" | "exigence"; ordre: number; libelle: string; poids: number; motifs: string[]; texte: string }

/** Métier et exigences d'une mission, tirés de ce que l'IA a déjà lu (critères obligatoires, compétences, souhaits). */
export async function elementsMission(supabase: SupabaseClient, missionId: string): Promise<ElementMission[]> {
  const { data: m } = await supabase.from("missions")
    .select("intitule, texte_besoin, criteres_matching, mission_competences(obligatoire, importance, competences(nom_canonique))").eq("id", missionId).maybeSingle();
  if (!m) return [];
  const c = (m.criteres_matching ?? null) as { metier?: { libelle: string; synonymes: string[] }; obligatoires?: { critere: string; synonymes: string[] }[]; souhaites?: string[] } | null;
  const motifs = (mots: string[]) => [...new Set(mots.map(motifSynonyme).filter((x): x is string => !!x))].slice(0, 12);
  const metierLib = c?.metier?.libelle || m.intitule;
  const elements: ElementMission[] = [{
    type: "metier", ordre: 0, libelle: metierLib, poids: 1, motifs: [],
    texte: [`Poste : ${m.intitule}`, `Métier : ${metierLib}${c?.metier?.synonymes?.length ? ` (${c.metier.synonymes.slice(0, 6).join(", ")})` : ""}`, (m.texte_besoin ?? "").slice(0, 1200)].filter(Boolean).join("\n"),
  }];
  const vus = new Set<string>();
  const cle = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const ajouter = (libelle: string, synonymes: string[], poids: number) => {
    const k = cle(libelle);
    if (!k || vus.has(k) || elements.length > 8) return;
    vus.add(k);
    const syn = [...new Set([libelle, ...synonymes])];
    elements.push({ type: "exigence", ordre: elements.length, libelle: libelle.slice(0, 120), poids, motifs: motifs(syn), texte: `Expérience réelle de ${libelle}${syn.length > 1 ? ` (${syn.slice(1, 6).join(", ")})` : ""}` });
  };
  for (const o of c?.obligatoires ?? []) ajouter(o.critere, o.synonymes ?? [], 3);
  const comps = ((m.mission_competences ?? []) as unknown as { obligatoire: boolean; importance: number; competences: { nom_canonique: string } | null }[])
    .filter((x) => x.competences?.nom_canonique).sort((a, b) => Number(b.obligatoire) - Number(a.obligatoire) || b.importance - a.importance);
  for (const x of comps.filter((x) => x.obligatoire)) ajouter(x.competences!.nom_canonique, [], 2);
  for (const s of (c?.souhaites ?? []).slice(0, 4)) ajouter(s, [], 1);
  for (const x of comps.filter((x) => !x.obligatoire)) ajouter(x.competences!.nom_canonique, [], 1);
  return elements;
}

/** Range le métier et les exigences de la mission avec leur empreinte, seulement si quelque chose a changé. */
export async function preparerMissionV3(supabase: SupabaseClient, missionId: string): Promise<boolean> {
  const elements = await elementsMission(supabase, missionId);
  if (!elements.length || !voyageConfigure()) return false;
  const hash = createHash("md5").update(JSON.stringify(elements)).digest("hex");
  const { data: deja } = await supabase.from("exigences_v3").select("source_hash").eq("mission_id", missionId).limit(1).maybeSingle();
  if (deja?.source_hash === hash) return true;
  const r = await empreintes(elements.map((e) => e.texte), "query");
  await supabase.from("exigences_v3").delete().eq("mission_id", missionId);
  const { error } = await supabase.from("exigences_v3").insert(elements.map((e, i) => ({ mission_id: missionId, ...e, empreinte: `[${r.vecteurs[i].join(",")}]`, source_hash: hash })));
  if (error) throw new Error(error.message);
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. Classement : toute la base notée, avec preuves
// ---------------------------------------------------------------------------------------------------------------------

/** Identifiants des premiers profils v3 d'une mission (sans charger les fiches) : vérification de la qualité. */
export async function premiersV3(supabase: SupabaseClient, missionId: string, nombre = 20): Promise<string[]> {
  if (!(await preparerMissionV3(supabase, missionId))) return [];
  const [{ data: m }, { data }, s] = await Promise.all([
    supabase.from("missions").select("annees_min").eq("id", missionId).maybeSingle(),
    supabase.rpc("classement_v3", { p_mission: missionId }),
    seuils(supabase),
  ]);
  const lignes = (data ?? []) as LigneV3[];
  const ctx = contexteMission(lignes, s);
  return lignes.map((l) => ({ id: l.consultant_id, n: noterV3(l, Number(m?.annees_min ?? 0) || null, s, ctx) }))
    .filter((x) => x.n.memeMetier).sort((a, b) => b.n.note - a.n.note).slice(0, nombre).map((x) => x.id);
}

/** Classement v3 d'une mission : tous les CV découpés, notés par la base ; les autres métiers sont écartés d'office. */
export async function classerMissionV3(supabase: SupabaseClient, missionId: string): Promise<LigneClassement[]> {
  if (!(await preparerMissionV3(supabase, missionId))) throw new Error("Mission sans métier ni exigence, ou service d'empreintes absent.");
  const [{ data: m }, { data, error }, s] = await Promise.all([
    supabase.from("missions").select("annees_min").eq("id", missionId).maybeSingle(),
    supabase.rpc("classement_v3", { p_mission: missionId }),
    seuils(supabase),
  ]);
  if (error) throw new Error(error.message);
  const lignes = (data ?? []) as LigneV3[];
  const ctx = contexteMission(lignes, s);
  const notes = lignes.map((l) => ({ l, n: noterV3(l, Number(m?.annees_min ?? 0) || null, s, ctx) }));
  const ids = notes.map((x) => x.l.consultant_id);
  const fiches = new Map((await chargerCandidats(supabase, ids)).map((c) => [c.consultant_id, c]));
  const resultat: LigneClassement[] = [];
  for (const { l, n } of notes) {
    const c = fiches.get(l.consultant_id);
    if (!c) continue;
    const detail: DetailIA = { recapitulatif: n.recapitulatif, analyse: n.analyse };
    resultat.push({
      consultant_id: c.consultant_id, prenom: c.prenom, nom: c.nom, trigramme: c.trigramme, telephone_e164: c.telephone_e164, email: c.email,
      intitule_poste: c.intitule_poste, disponibilite: c.disponibilite, disponible_le: c.disponible_le, pdf_anonyme_url: c.pdf_anonyme_url,
      word_url: c.word_url?.includes("sharepoint.com") ? c.word_url : null,
      annees_experience: c.annees_experience === null ? null : Number(c.annees_experience),
      resultat: { score: n.note, elimine: !n.memeMetier, motifsElimination: n.memeMetier ? [] : [`Autre métier : ${l.metier_role ?? "non déterminé"}`], raisons: [], alertes: [] },
      avisIA: { verdict: n.note >= 60 ? "pertinent" : n.note >= 40 ? "a_etudier" : "hors_sujet", raison: n.raison, note: n.note, detail },
      similarite: l.metier_sim, eligible: n.memeMetier,
    });
  }
  // CV Word rangé dans SharePoint pour les cartes affichées (comme le classement précédent).
  const premiers = resultat.filter((x) => !x.resultat.elimine).sort((a, b) => b.resultat.score - a.resultat.score);
  const sansWord = premiers.slice(0, 60).filter((x) => !x.word_url).map((x) => x.consultant_id);
  if (sansWord.length) {
    const { data: docs } = await supabase.from("documents").select("consultant_id, url_web").in("consultant_id", sansWord).eq("type", "word_nominatif")
      .eq("supprime_sharepoint", false).ilike("url_web", "%sharepoint.com%").order("modifie_sharepoint_le", { ascending: false, nullsFirst: false });
    const par = new Map<string, string>();
    for (const d of docs ?? []) if (!par.has(d.consultant_id)) par.set(d.consultant_id, d.url_web);
    for (const x of resultat) x.word_url ??= par.get(x.consultant_id) ?? null;
  }
  return [...premiers, ...resultat.filter((x) => x.resultat.elimine).sort((a, b) => b.resultat.score - a.resultat.score)];
}
