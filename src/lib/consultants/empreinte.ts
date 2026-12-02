import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";
import { assurerEmpreinteConsultant } from "@/lib/ai/empreintes";
import { demanderPassageMatching } from "@/lib/supabase/taches";


/**
 * Profil ajouté ou modifié (fiche, CV) : son empreinte de sens est recalculée tout de suite (gratuit), puis un passage du
 * matching est demandé pour le comparer aux missions travaillées (règle du 02/12/2026).
 */
export async function evaluerProfil(consultantId: string, supabase: SupabaseClient = clientSupabaseAdmin()): Promise<string[]> {
  if (!(await assurerEmpreinteConsultant(supabase, consultantId).catch(() => false))) return [];
  // Règle du 02/12/2026 : dès que son CV est lu, le candidat est comparé aux missions travaillées (passage du matching
  // demandé tout de suite, au plus un toutes les 3 minutes) ; s'il est noté 31 ou plus, il rejoint leurs profils.
  await demanderPassageMatching(supabase).catch(() => false);
  return [];
}

/** À appeler après l'enregistrement d'une fiche ou d'un CV : l'évaluation se fait juste après la réponse. */
export function evaluerProfilApres(consultantId: string): void {
  try {
    after(() => evaluerProfil(consultantId).then(() => undefined).catch((e) => console.error("Matching du profil :", (e as Error).message)));
  } catch { /* hors requête : la tâche « matching » s'en charge */ }
}
