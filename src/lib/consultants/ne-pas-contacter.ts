import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Fiches « Ne pas contacter » (décision du 29/11/2026) : l'IA ne lit plus leur CV, ni pour le profil, ni pour le matching,
 * ni pour le parcours Collective. Leurs notes déjà calculées sont gardées (elles ne sont simplement plus proposées).
 */
export async function idsNePasContacter(supabase: SupabaseClient): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let i = 0; ; i += 1000) {
    const { data } = await supabase.from("consultants").select("id").eq("statut", "ne_pas_contacter").range(i, i + 999);
    for (const d of data ?? []) ids.add(d.id as string);
    if (!data || data.length < 1000) break;
  }
  return ids;
}
