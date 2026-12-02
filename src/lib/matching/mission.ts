import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { empreintes, voyageConfigure } from "@/lib/ai/empreintes";

/**
 * Mission vue par le matching (v5, seule version depuis le 02/12/2026) : fiche de la mission, texte lu par l'IA (sans TJM),
 * métier et critères à évaluer (table exigences_v3 : le nom de la table date de la v3, son contenu sert à la v5).
 */

export interface Mission { intitule: string; client: string | null; texte_besoin: string | null; localisation: string | null; competences: { nom: string; obligatoire: boolean }[] }

export async function chargerMission(supabase: SupabaseClient, missionId: string): Promise<Mission | null> {
  const { data: m } = await supabase.from("missions").select("intitule, client, texte_besoin, localisation, mission_competences(obligatoire, competences(nom_canonique))").eq("id", missionId).maybeSingle();
  if (!m) return null;
  const competences = ((m.mission_competences ?? []) as unknown as { obligatoire: boolean; competences: { nom_canonique: string } | null }[])
    .map((c) => ({ nom: c.competences?.nom_canonique ?? "?", obligatoire: c.obligatoire }));
  return { intitule: m.intitule, client: m.client, texte_besoin: m.texte_besoin, localisation: m.localisation, competences };
}

/** Texte de la mission lu par l'IA (sans TJM). */
export async function texteMissionIA(supabase: SupabaseClient, missionId: string): Promise<string> {
  const { data: m } = await supabase.from("missions").select("intitule, client, texte_besoin").eq("id", missionId).maybeSingle();
  return `MISSION : ${m?.intitule ?? ""}${m?.client ? ` — ${m.client}` : ""}\n${String(m?.texte_besoin ?? "").replace(/(tjm|taux journalier|tarif)[^\n]*/gi, "").slice(0, 6000)}`;
}

const ACCENTS: Record<string, string> = { a: "[aàâäá]", e: "[eéèêë]", i: "[iîïí]", o: "[oôöó]", u: "[uùûüú]", c: "[cç]", y: "[yÿ]" };

/** Expression d'un synonyme : sans tenir compte des accents ; début de mot ; fin de mot aussi pour les sigles courts (« ba », « sap »). */
export function motifSynonyme(synonyme: string): string | null {
  const s = synonyme.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  if (s.length < 2) return null;
  // Séparateurs facultatifs : « full stack » trouve aussi « fullstack » et « full-stack ».
  const echappe = [...s.replace(/[\s\-_/]+/g, " ")].map((ch) => ACCENTS[ch] ?? (/[a-z0-9 ]/.test(ch) ? ch : `\\${ch}`)).join("").replace(/ /g, "[\\s\\-_/]*");
  return `\\m${echappe}${s.length <= 4 ? "\\M" : ""}`;
}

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
export async function preparerMission(supabase: SupabaseClient, missionId: string): Promise<boolean> {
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
