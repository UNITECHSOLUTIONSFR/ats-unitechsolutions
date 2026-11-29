import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Texte complet des CV (anonymisé) des consultants découpés : utilisé par l'ancien matching v3 avec l'IA. */
export async function textesCV(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const [{ data }, { data: fiches }] = await Promise.all([
    supabase.from("dossiers_cv").select("consultant_id, documents(texte_extrait)").in("consultant_id", ids),
    supabase.from("consultants").select("id, prenom, nom").in("id", ids),
  ]);
  const noms = new Map((fiches ?? []).map((f) => [f.id as string, [f.prenom, ...String(f.nom ?? "").split(/\s+/)].filter((x) => x && x !== "—" && x.length > 2) as string[]]));
  // CV envoyés sans nom ni coordonnées (emails, téléphones, nom et prénom retirés).
  const anonyme = (id: string, t: string) => (noms.get(id) ?? []).reduce((acc, n) => acc.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[nom]"), t)
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}/g, "[téléphone]");
  return new Map((data ?? []).map((d) => [d.consultant_id as string,
    anonyme(d.consultant_id as string, String((d.documents as unknown as { texte_extrait: string } | null)?.texte_extrait ?? "")).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").slice(0, 9000)]));
}
