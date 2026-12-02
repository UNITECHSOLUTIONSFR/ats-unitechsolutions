import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Demande un passage de la tâche « matching » tout de suite (règle du 02/12/2026 : une mission qui arrive est lue aussitôt ;
 * un nouveau candidat est comparé aux missions travaillées dès que son CV est lu). Au plus un appel toutes les 3 minutes :
 * un passage traite d'un coup tout ce qui est arrivé entre-temps.
 */
export async function demanderPassageMatching(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.from("reglages").select("valeur").eq("cle", "matching_demande_le").maybeSingle();
  if (Date.now() - Date.parse(String(data?.valeur ?? "1970-01-01")) < 3 * 60_000) return false;
  await supabase.from("reglages").upsert({ cle: "matching_demande_le", valeur: new Date().toISOString() });
  const { error } = await supabase.rpc("lancer_tache_planifiee", { p_tache: "matching" });
  if (error) { console.error("Passage du matching :", error.message); return false; }
  return true;
}
