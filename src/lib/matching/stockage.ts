import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";
import type { LigneClassement } from "./classement";
import { calculerEmpreintesConsultants } from "@/lib/ai/empreintes";
import { lireMissionV5, nouveauxCVMissionV5, releverLotsSansSuite, VERSION_MOTEUR_V5 } from "./v5";
import { colonneTravaillee } from "@/lib/metier/colonnes";

/**
 * Classements rangés dans la base (table classements_mission) : calculés en arrière-plan par le matching v5 (seule version
 * depuis le 02/12/2026), lus instantanément par les écrans.
 * - Une mission ouverte est lue UNE fois (comparée par le sens à toute la base, 500 CV notés par l'IA), jamais recalculée,
 *   même modifiée ; une lecture incomplète (temps, plafond IA) reprend au passage suivant sans rien repayer.
 * - Les nouveaux CV ne sont comparés aux missions que si le réglage « matching_comparer_nouveaux_cv » le permet.
 */

export interface ClassementResume {
  total: number;
  pertinents: number;
  eligibles?: number | null;
  /** Les profils notés, du plus haut au plus bas. */
  top: LigneClassement[];
}
export interface ClassementStocke extends ClassementResume {
  calculeLe: string | null;
  version?: string | null;
  /** Vrai quand une lecture est demandée ou en cours : le classement affiché est celui d'avant. */
  miseAJour: boolean;
}

/**
 * Classement d'une mission : celui déjà lu par la v5 s'il est complet ; sinon la mission est lue maintenant (temps imparti :
 * 4 minutes ; la suite reprend au passage suivant).
 */
export async function calculerEtRanger(missionId: string, supabase: SupabaseClient = clientSupabaseAdmin()): Promise<ClassementResume> {
  const [{ data: deja }, { data: m }] = await Promise.all([
    supabase.from("classements_mission").select("version, a_recalculer").eq("mission_id", missionId).maybeSingle(),
    supabase.from("missions").select("statut, trello_colonne").eq("id", missionId).maybeSingle(),
  ]);
  // Lues seulement : les missions ouvertes des colonnes travaillées (Missions en cours, Sourcing Anaëlle, Sourcing Amadou),
  // règle du 02/12/2026 ; toutes les autres : aucun appel à l'IA.
  const lisible = m?.statut === "ouverte" && colonneTravaillee(m.trello_colonne as string | null);
  if (lisible && (deja?.version !== VERSION_MOTEUR_V5 || deja.a_recalculer)) await lireMissionV5(supabase, missionId, Date.now() + 230_000);
  return (await lireClassement(supabase, missionId)) ?? { total: 0, pertinents: 0, eligibles: null, top: [] };
}

/** Dernier classement rangé (sans le détail des scores). Null si la mission n'a jamais été classée. */
export async function lireClassement(supabase: SupabaseClient, missionId: string): Promise<ClassementStocke | null> {
  const { data } = await supabase.from("classements_mission")
    .select("total, pertinents, eligibles, top, calcule_le, a_recalculer, en_calcul_depuis, version").eq("mission_id", missionId).maybeSingle();
  if (!data?.calcule_le) return null;
  return {
    total: data.total, pertinents: data.pertinents, eligibles: data.eligibles as number | null, top: data.top as LigneClassement[], calculeLe: data.calcule_le,
    miseAJour: data.a_recalculer || !!data.en_calcul_depuis, version: data.version as string | null,
  };
}

/**
 * Classement à afficher : celui rangé dans la base, lu sans aucun calcul. Une mission jamais classée (toute nouvelle)
 * n'est plus calculée pendant l'ouverture de l'écran (jusqu'à une minute d'attente avec la lecture des CV par l'IA) :
 * le calcul est demandé en arrière-plan et l'écran indique « classement en préparation » (constat du 19/11/2026).
 */
export async function classementAAfficher(missionId: string, supabase: SupabaseClient = clientSupabaseAdmin()): Promise<ClassementStocke> {
  const range = await lireClassement(supabase, missionId);
  if (range) return range;
  // Jamais lue : la tâche « matching » la lira à son prochain passage (aucun appel payant pendant l'ouverture de l'écran).
  await demanderRecalcul(supabase, [missionId]).catch(() => undefined);
  return { total: 0, pertinents: 0, eligibles: null, top: [], calculeLe: null, miseAJour: true };
}

/** Nombre de profils pertinents et 3 premiers profils de plusieurs missions, en une lecture (liste des missions). */
export async function resumesMissions(supabase: SupabaseClient, missionIds: string[]): Promise<Map<string, { pertinents: number; premiers: LigneClassement[] }>> {
  if (!missionIds.length) return new Map();
  const { data } = await supabase.from("classements_mission").select("mission_id, pertinents, premiers")
    .in("mission_id", missionIds).not("calcule_le", "is", null);
  return new Map((data ?? []).map((r) => [r.mission_id as string, { pertinents: r.pertinents as number, premiers: ((r.premiers ?? []) as LigneClassement[]).slice(0, 5) }]));
}

/** Mission nouvelle : sa ligne de classement est créée (vide) ; la tâche « matching » la lira. Une mission déjà lue ne l'est pas deux fois. */
export async function demanderRecalcul(supabase: SupabaseClient, missionIds: string[]): Promise<void> {
  if (!missionIds.length) return;
  await supabase.from("classements_mission").upsert(missionIds.map((id) => ({ mission_id: id })), { onConflict: "mission_id", ignoreDuplicates: true });
}

/** Les premiers profils (10 au plus) de plusieurs missions, en une lecture légère (tableau de bord). */
export async function premiersProfils(supabase: SupabaseClient, missionIds: string[]): Promise<Map<string, LigneClassement[]>> {
  if (!missionIds.length) return new Map();
  const { data } = await supabase.from("classements_mission").select("mission_id, premiers").in("mission_id", missionIds).not("calcule_le", "is", null);
  return new Map((data ?? []).map((r) => [r.mission_id as string, (r.premiers ?? []) as LigneClassement[]]));
}

/** Empreintes de sens des consultants, recalculées seulement quand quelque chose a changé depuis la dernière vérification. */
async function empreintesSiChangement(supabase: SupabaseClient): Promise<void> {
  const dernier = (table: string) => supabase.from(table).select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle()
    .then((r) => Date.parse(String((r.data as { updated_at?: string } | null)?.updated_at ?? "1970-01-01")));
  const [changement, { data: marque }] = await Promise.all([
    Promise.all(["consultants", "profils", "consultant_competences", "documents", "tableau_lignes"].map(dernier)).then((t) => Math.max(...t)),
    supabase.from("reglages").select("valeur").eq("cle", "empreintes_verifiees_le").maybeSingle(),
  ]);
  const verifie = Date.parse(String(marque?.valeur ?? "1970-01-01"));
  if (changement <= verifie) return;
  const debutVerification = new Date().toISOString();
  // Marge de 2 minutes : une modification enregistrée pendant la vérification précédente n'est pas oubliée.
  const depuis = marque?.valeur ? new Date(verifie - 120_000).toISOString() : undefined;
  const r = await calculerEmpreintesConsultants(supabase, 60_000, 2_000, depuis);
  // Tout est à jour : la vérification suivante n'aura lieu qu'après un nouveau changement.
  if (!r.restantes) await supabase.from("reglages").upsert({ cle: "empreintes_verifiees_le", valeur: debutVerification });
}

/**
 * Missions à lire par le matching v5 : missions ouvertes des colonnes travaillées (Missions en cours, Sourcing Anaëlle,
 * Sourcing Amadou, règle du 02/12/2026), jamais lues ou lecture incomplète, et déjà analysées depuis Trello (compétences
 * connues). Une mission déjà lue n'est jamais relue. Toute autre colonne (« Sourcing M.CISSE » comprise) : jamais lue (0 $).
 */
export function missionsALire<M extends { id: unknown; trello_colonne?: unknown; trello_carte_id?: unknown; trello_empreinte?: unknown }>(
  missions: M[], parMission: Map<string, { calcule_le?: unknown; version?: unknown; a_recalculer?: unknown }>,
): M[] {
  return missions.filter((m) => {
    if (!colonneTravaillee(m.trello_colonne as string | null)) return false;
    if (m.trello_carte_id && !m.trello_empreinte) return false; // pas encore analysée depuis Trello : lue au passage suivant
    const l = parMission.get(m.id as string);
    if (l?.version === VERSION_MOTEUR_V5) return !!l.a_recalculer;
    return !l || !l.calcule_le;
  });
}

/**
 * Passage du matching par le sens (décision du 25/11/2026), toutes les 10 minutes :
 * 1. empreintes des CV nouveaux ou modifiés (gratuites) ;
 * 2. missions ouvertes des colonnes travaillées à lire : nouvelles (jamais lues)
 *    et celles dont la lecture n'est pas terminée ; chacune est comparée à toute la base puis ses 500 plus proches lues ;
 * 3. nouveaux CV comparés aux missions ouvertes déjà lues.
 */
export async function recalculerEnAttente(supabase: SupabaseClient, budgetMs = 230_000): Promise<{ recalcules: number; restants: number; erreurs: string[]; nouveauxCV: number }> {
  const debut = Date.now();
  const finAvant = debut + budgetMs;
  await empreintesSiChangement(supabase).catch((e) => console.error("Empreintes :", (e as Error).message));
  const erreurs: string[] = [];
  const [{ data: missions }, { data: lignes }] = await Promise.all([
    supabase.from("missions").select("id, created_at, trello_colonne, trello_carte_id, trello_empreinte").eq("statut", "ouverte").order("created_at", { ascending: false }),
    supabase.from("classements_mission").select("mission_id, calcule_le, version, a_recalculer, cv_verifies_le, seuil_sens"),
  ]);
  const parMission = new Map((lignes ?? []).map((l) => [l.mission_id as string, l]));
  const aLire = missionsALire(missions ?? [], parMission);
  let recalcules = 0;
  for (const m of aLire) {
    if (Date.now() > finAvant - 30_000) break;
    try {
      await lireMissionV5(supabase, m.id as string, finAvant);
      recalcules++;
    } catch (e) {
      erreurs.push(`${String(m.id).slice(0, 8)} : ${(e as Error).message.slice(0, 120)}`);
      await supabase.from("classements_mission").update({ erreur: (e as Error).message.slice(0, 300) }).eq("mission_id", m.id);
    }
  }
  // Lots dont la mission n'est plus lue (fermée ou sortie des colonnes travaillées) : notes relevées (29/12/2026).
  await releverLotsSansSuite(supabase, new Set([...aLire, ...(missions ?? []).filter((m) => colonneTravaillee(m.trello_colonne as string | null))].map((m) => m.id as string))).catch((e) => erreurs.push(`lots : ${(e as Error).message}`));
  // Nouveaux CV : comparés aux missions ouvertes déjà lues par le sens. Outil propre (29/11/2026) : une seule question à la
  // base (date de la dernière empreinte) ; une mission déjà à jour n'est plus interrogée (avant : 18 requêtes et 18 écritures
  // toutes les 10 minutes, même sans aucun nouveau CV).
  let nouveauxCV = 0;
  // Interrupteur (29/11/2026, décision de l'utilisatrice) : les nouveaux CV enrichissent la base (lecture IA, empreinte)
  // mais ne sont plus comparés aux missions existantes tant que « matching_comparer_nouveaux_cv » vaut false.
  const { data: comparer } = await supabase.from("reglages").select("valeur").eq("cle", "matching_comparer_nouveaux_cv").maybeSingle();
  if (comparer?.valeur === false) return { recalcules, restants: Math.max(0, aLire.length - recalcules), erreurs, nouveauxCV };
  const { data: derniere } = await supabase.from("empreintes_consultants").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const derniereEmpreinte = Date.parse(String(derniere?.updated_at ?? "1970-01-01"));
  for (const m of missions ?? []) {
    if (Date.now() > finAvant - 20_000) break;
    const l = parMission.get(m.id as string);
    if (!colonneTravaillee(m.trello_colonne as string | null)) continue; // nouveaux CV comparés aux seules missions travaillées
    if (l?.version !== VERSION_MOTEUR_V5 || !l.calcule_le || l.seuil_sens == null || aLire.some((x) => x.id === m.id)) continue;
    if (derniereEmpreinte <= Date.parse(String(l.cv_verifies_le ?? l.calcule_le))) continue;
    try { nouveauxCV += await nouveauxCVMissionV5(supabase, m.id as string, String(l.cv_verifies_le ?? l.calcule_le), Number(l.seuil_sens), finAvant); }
    catch (e) { erreurs.push(`nouveaux CV ${String(m.id).slice(0, 8)} : ${(e as Error).message.slice(0, 100)}`); }
  }
  return { recalcules, restants: aLire.length - recalcules, erreurs, nouveauxCV };
}
