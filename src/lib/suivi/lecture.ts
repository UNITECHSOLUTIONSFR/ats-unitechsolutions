import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DISPO_ANCIENNE_JOURS, LIGNES_PAR_PAGE } from "./regles";

/** Lectures des écrans « Suivi » (29/12/2026) : listes à traiter, sans IA. Chaque liste est une question simple à la base. */

export interface FicheCourte { id: string; prenom: string; nom: string; intitule_poste: string | null; disponibilite: string | null; disponible_le: string | null; disponibilite_maj_le: string | null; mission_fin: string | null; dernier_contact_le: string | null; statut: string | null }
const CHAMPS_FICHE = "id, prenom, nom, intitule_poste, disponibilite, disponible_le, disponibilite_maj_le, mission_fin, dernier_contact_le, statut";
const plage = (debut: number) => [debut, debut + LIGNES_PAR_PAGE - 1] as const;
const avecTotal = <T>(r: { data: unknown; count: number | null }) => ({ lignes: (r.data ?? []) as T[], total: r.count ?? 0 });

/** Consultants qui se libèrent d'ici N jours (date de disponibilité ou fin de mission), les plus proches d'abord. */
export async function bientotLibres(supabase: SupabaseClient, aujourdhui: string, jusquAu: string, debut: number) {
  const r = await supabase.from("consultants").select(CHAMPS_FICHE, { count: "exact" }).neq("statut", "ne_pas_contacter")
    .or(`and(disponible_le.gte.${aujourdhui},disponible_le.lte.${jusquAu}),and(mission_fin.gte.${aujourdhui},mission_fin.lte.${jusquAu})`)
    .order("disponible_le", { ascending: true, nullsFirst: false }).range(...plage(debut));
  return avecTotal<FicheCourte>(r);
}

/** Disponibilités à vérifier : jamais mises à jour ou mises à jour il y a plus de 3 mois (les plus anciennes d'abord). */
export async function disposAnciennes(supabase: SupabaseClient, debut: number, maintenant = Date.now()) {
  const limite = new Date(maintenant - DISPO_ANCIENNE_JOURS * 86_400_000).toISOString();
  const r = await supabase.from("consultants").select(CHAMPS_FICHE, { count: "exact" }).neq("statut", "ne_pas_contacter")
    .or(`disponibilite_maj_le.is.null,disponibilite_maj_le.lt.${limite}`)
    .order("disponibilite_maj_le", { ascending: true, nullsFirst: false }).range(...plage(debut));
  return avecTotal<FicheCourte>(r);
}

/** Derniers contacts : du plus ancien au plus récent ; « avant » = seulement ceux pas contactés depuis cette date ; « jamais » = jamais contactés. */
export async function derniersContacts(supabase: SupabaseClient, debut: number, options: { avant: string | null; jamais: boolean }) {
  let q = supabase.from("consultants").select(CHAMPS_FICHE, { count: "exact" }).neq("statut", "ne_pas_contacter");
  q = options.jamais ? q.is("dernier_contact_le", null).order("created_at", { ascending: false })
    : (options.avant ? q.lt("dernier_contact_le", options.avant) : q.not("dernier_contact_le", "is", null)).order("dernier_contact_le", { ascending: true });
  return avecTotal<FicheCourte>(await q.range(...plage(debut)));
}

export interface EnvoiEnAttente { proposition_id: string; mission_id: string; intitule: string; client: string | null; consultant_id: string; prenom: string; nom: string; envoye_le: string }
/** Profils envoyés au client sans réponse (ni retenu ni refusé), les plus anciens envois d'abord. */
export async function envoisEnAttente(supabase: SupabaseClient): Promise<EnvoiEnAttente[]> {
  const { data } = await supabase.rpc("envois_en_attente");
  return (data ?? []) as EnvoiEnAttente[];
}

export interface MissionSansEnvoi { id: string; intitule: string; client: string | null; trello_colonne: string | null; responsable_id: string | null; created_at: string; proposes: number }
/** Missions ouvertes sans aucun profil envoyé au client, les plus anciennes d'abord. */
export async function missionsSansEnvoi(supabase: SupabaseClient): Promise<MissionSansEnvoi[]> {
  const { data } = await supabase.rpc("missions_sans_envoi");
  return (data ?? []) as MissionSansEnvoi[];
}

export interface DossierIncomplet { id: string; prenom: string; nom: string; statut: string; sans_cv: boolean; sans_coordonnees: boolean; sans_dispo: boolean; sans_tjm: boolean }
/** Dossiers incomplets (hors « Ne pas contacter »), les fiches modifiées le plus récemment d'abord. */
export async function dossiersIncomplets(supabase: SupabaseClient, debut: number): Promise<{ lignes: DossierIncomplet[]; total: number }> {
  const { data } = await supabase.rpc("dossiers_incomplets", { p_debut: debut, p_nombre: LIGNES_PAR_PAGE });
  const lignes = (data ?? []) as (DossierIncomplet & { total: number })[];
  return { lignes, total: Number(lignes[0]?.total ?? 0) };
}

export interface GroupeDoublon { motif: string; valeur: string; fiches: { id: string; prenom: string; nom: string; email: string | null; telephone_e164: string | null; created_at: string }[] }
/** Doublons probables de toute la base (même prénom et nom, même email, même téléphone), avec les fiches de chaque groupe. */
export async function doublonsProbables(supabase: SupabaseClient): Promise<GroupeDoublon[]> {
  const { data } = await supabase.rpc("doublons_probables");
  const groupes = (data ?? []) as { motif: string; valeur: string; ids: string[] }[];
  const ids = [...new Set(groupes.flatMap((g) => g.ids))];
  const fiches = new Map<string, GroupeDoublon["fiches"][number]>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data: lot } = await supabase.from("consultants").select("id, prenom, nom, email, telephone_e164, created_at").in("id", ids.slice(i, i + 200));
    for (const f of lot ?? []) fiches.set(f.id, f);
  }
  return groupes.map((g) => ({ motif: g.motif, valeur: g.valeur, fiches: g.ids.map((id) => fiches.get(id)).filter((f) => !!f) }));
}
