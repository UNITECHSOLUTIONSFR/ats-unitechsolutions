import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Vivier { id: string; nom: string; cree_par: string | null; membres: number }
export interface MembreVivier { consultant_id: string; prenom: string; nom: string; intitule_poste: string | null; disponibilite: string | null; statut: string | null; ajoute_le: string }

/** Tous les viviers de l'équipe, par ordre alphabétique, avec leur nombre de consultants. */
export async function listeViviers(supabase: SupabaseClient): Promise<Vivier[]> {
  const { data } = await supabase.from("viviers").select("id, nom, cree_par, viviers_consultants(count)").order("nom");
  return (data ?? []).map((v) => ({ id: v.id, nom: v.nom, cree_par: v.cree_par, membres: Number((v.viviers_consultants as unknown as { count: number }[])?.[0]?.count ?? 0) }));
}

/** Consultants d'un vivier, les derniers ajoutés d'abord. */
export async function membresVivier(supabase: SupabaseClient, vivierId: string): Promise<MembreVivier[]> {
  const { data } = await supabase.from("viviers_consultants").select("consultant_id, created_at, consultant:consultants(prenom, nom, intitule_poste, disponibilite, statut)")
    .eq("vivier_id", vivierId).order("created_at", { ascending: false });
  return (data ?? []).map((m) => {
    const c = m.consultant as unknown as { prenom: string; nom: string; intitule_poste: string | null; disponibilite: string | null; statut: string | null } | null;
    return { consultant_id: m.consultant_id, prenom: c?.prenom ?? "", nom: c?.nom ?? "", intitule_poste: c?.intitule_poste ?? null, disponibilite: c?.disponibilite ?? null, statut: c?.statut ?? null, ajoute_le: m.created_at };
  });
}

/** Identifiants des viviers où se trouve une fiche. */
export async function viviersDeLaFiche(supabase: SupabaseClient, consultantId: string): Promise<string[]> {
  const { data } = await supabase.from("viviers_consultants").select("vivier_id").eq("consultant_id", consultantId);
  return (data ?? []).map((v) => v.vivier_id as string);
}
