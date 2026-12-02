import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";
import { assurerEmpreinteConsultant } from "@/lib/ai/empreintes";


/**
 * Profil ajouté ou modifié (fiche, CV) : son empreinte de sens est recalculée tout de suite (gratuit). Depuis le 24/11/2026,
 * il n'est plus comparé immédiatement aux missions (voir la tâche « matching »).
 */
export async function evaluerProfil(consultantId: string, supabase: SupabaseClient = clientSupabaseAdmin()): Promise<string[]> {
  if (!(await assurerEmpreinteConsultant(supabase, consultantId).catch(() => false))) return [];
  // Matching v5 : plus de comparaison immédiate. Un nouveau CV n'est comparé aux missions déjà lues que par la tâche
  // « matching », et seulement si le réglage « matching_comparer_nouveaux_cv » le permet (false depuis le 29/11/2026).
  return [];
}

/** À appeler après l'enregistrement d'une fiche ou d'un CV : l'évaluation se fait juste après la réponse. */
export function evaluerProfilApres(consultantId: string): void {
  try {
    after(() => evaluerProfil(consultantId).then(() => undefined).catch((e) => console.error("Matching du profil :", (e as Error).message)));
  } catch { /* hors requête : la tâche « matching » s'en charge */ }
}
