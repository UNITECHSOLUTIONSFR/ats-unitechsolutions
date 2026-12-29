import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Rappel { id: string; consultant_id: string; le: string; motif: string; pour: string; fait_le: string | null; consultant?: { prenom: string; nom: string } | null }

const CHAMPS = "id, consultant_id, le, motif, pour, fait_le";

/** Rappels à faire d'une personne jusqu'au jour donné compris (retards et jour même), du plus ancien au plus récent. */
export async function rappelsAFaire(supabase: SupabaseClient, pour: string, jusquAu: string): Promise<Rappel[]> {
  const { data } = await supabase.from("rappels").select(`${CHAMPS}, consultant:consultants(prenom, nom)`)
    .eq("pour", pour).is("fait_le", null).lte("le", jusquAu).order("le");
  return (data ?? []) as unknown as Rappel[];
}

/** Tous les rappels à faire, à venir compris : d'une personne, ou de toute l'équipe (pour = null). */
export async function rappelsOuverts(supabase: SupabaseClient, pour: string | null): Promise<Rappel[]> {
  let q = supabase.from("rappels").select(`${CHAMPS}, consultant:consultants(prenom, nom)`).is("fait_le", null);
  if (pour) q = q.eq("pour", pour);
  const { data } = await q.order("le");
  return (data ?? []) as unknown as Rappel[];
}

/** Rappels d'une fiche (faits et à faire), les à faire d'abord. */
export async function rappelsFiche(supabase: SupabaseClient, consultantId: string): Promise<Rappel[]> {
  const { data } = await supabase.from("rappels").select(CHAMPS).eq("consultant_id", consultantId).order("fait_le", { ascending: false, nullsFirst: true }).order("le");
  return (data ?? []) as Rappel[];
}
