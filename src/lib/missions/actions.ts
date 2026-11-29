"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import { recalculerApres } from "@/lib/matching/recalcul";
import { exigerUtilisateur } from "@/lib/acces";
import { exigerAdmin } from "@/lib/acces-admin";
import { extraireExigencesMission, ErreurIA, type UsageIA } from "@/lib/ai";
import { enregistrerUsages } from "@/lib/ai/journal";
import { resoudreCompetences } from "@/lib/matching/competences";
import { extraireTexte } from "@/lib/sharepoint/extraction";

export interface EtatFormulaireMission {
  erreur?: string;
}

const STATUTS_PROPOSITION = ["propose", "appele", "envoye_client", "retenu", "refuse"] as const;
const STATUTS_MISSION = ["ouverte", "pourvue", "fermee"] as const;

export interface BrouillonMission {
  texte: string;
  client: string | null;
  intitule: string;
  localisation: string | null;
  date_debut: string | null; // AAAA-MM-JJ
  annees_min: number | null;
  seniorite: "junior" | "confirme" | "senior" | "expert" | null;
  competences: { nom: string; obligatoire: boolean; importance: number; annees_min: number | null }[];
}
export interface EtatAnalyseMission { erreur?: string; brouillon?: BrouillonMission }

/**
 * Étape 1 : lit la fiche mission (PDF, Word, ou texte collé) et pré-remplit le formulaire grâce à l'IA (Haiku).
 * Rien n'est enregistré : la personne relit et corrige avant de créer la mission.
 */
export async function analyserBesoin(_e: EtatAnalyseMission, formData: FormData): Promise<EtatAnalyseMission> {
  await exigerUtilisateur();
  let texte = String(formData.get("texte_besoin") ?? "").trim();
  const fichier = formData.get("fichier");
  if (fichier instanceof File && fichier.size > 0) {
    if (fichier.size > 4 * 1024 * 1024) return { erreur: "Fichier trop lourd (4 Mo au maximum)." };
    if (!/\.(pdf|docx|doc|txt)$/i.test(fichier.name)) return { erreur: "Formats acceptés : PDF, Word ou texte." };
    const extrait = await extraireTexte(Buffer.from(await fichier.arrayBuffer()), fichier.name);
    if (!extrait.extractible) return { erreur: "Ce fichier ne contient pas de texte lisible (document scanné ?). Collez le texte à la place." };
    texte = [extrait.texte, texte].filter(Boolean).join("\n\n");
  }
  if (texte.length < 30) return { erreur: "Importez la fiche mission ou collez le texte complet du besoin." };
  let usages: UsageIA[] = [];
  try {
    const r = await extraireExigencesMission(texte);
    usages = r.usages;
    const ex = r.donnees;
    return {
      brouillon: {
        texte, client: ex.client, intitule: ex.intitule, localisation: ex.localisation,
        date_debut: /^\d{4}-\d{2}-\d{2}$/.test(ex.date_debut ?? "") ? ex.date_debut : null,
        annees_min: ex.annees_min, seniorite: ex.seniorite, competences: ex.competences,
      },
    };
  } catch (e) {
    usages = (e as { usages?: UsageIA[] }).usages ?? usages;
    return { erreur: e instanceof ErreurIA ? `Lecture automatique impossible : ${e.message}` : "La fiche n'a pas pu être lue. Réessayez dans un instant." };
  } finally {
    await enregistrerUsages(usages, "mission:analyse").catch(() => {});
  }
}

/** Étape 2 : crée la mission avec les valeurs relues (sans nouvel appel à l'IA), puis ouvre le classement. */
export async function creerMission(_e: EtatFormulaireMission, formData: FormData): Promise<EtatFormulaireMission> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  let b: BrouillonMission;
  try { b = JSON.parse(String(formData.get("brouillon") ?? "")) as BrouillonMission; } catch { return { erreur: "Formulaire incomplet." }; }
  const texteChamp = (k: string) => String(formData.get(k) ?? "").trim() || null;
  const intitule = texteChamp("intitule");
  if (!intitule) return { erreur: "Le poste est obligatoire." };
  const annees = Number(formData.get("annees_min"));
  const seniorite = String(formData.get("seniorite") ?? "");
  const dateDebut = texteChamp("date_debut");
  const competences = b.competences.filter((c) => c.nom.trim());

  let missionId: string;
  try {
    const correspondance = await resoudreCompetences(supabase, competences.map((c) => c.nom));
    const { data: mission, error } = await supabase.from("missions").insert({
      client: texteChamp("client"), intitule, texte_besoin: b.texte,
      responsable_id: utilisateur.id, // la personne qui crée la mission en est responsable d'office (un admin peut réassigner)
      exigences: { ...b, competences },
      localisation: texteChamp("localisation"),
      date_debut: dateDebut && /^\d{4}-\d{2}-\d{2}$/.test(dateDebut) ? dateDebut : null,
      annees_min: Number.isFinite(annees) && annees > 0 ? annees : null,
      seniorite: ["junior", "confirme", "senior", "expert"].includes(seniorite) ? seniorite : null,
      cree_par: utilisateur.id,
    }).select("id").single();
    if (error || !mission) throw new Error(error?.message ?? "Mission non enregistrée");
    missionId = mission.id;

    const lignes = new Map<string, { obligatoire: boolean; importance: number; annees_min: number | null }>();
    for (const c of competences) for (const id of correspondance.get(c.nom) ?? []) {
      const deja = lignes.get(id);
      lignes.set(id, {
        obligatoire: c.obligatoire || !!deja?.obligatoire,
        importance: Math.min(3, Math.max(1, Math.max(c.importance, deja?.importance ?? 1))),
        annees_min: c.annees_min ?? deja?.annees_min ?? null,
      });
    }
    if (lignes.size) {
      await supabase.from("mission_competences").insert([...lignes].map(([competence_id, v]) => ({ mission_id: missionId, competence_id, ...v })));
    }
  } catch {
    return { erreur: "La mission n'a pas pu être enregistrée. Réessayez dans un instant." };
  }
  revalidatePath("/missions");
  updateTag("accueil");
  redirect(`/missions/${missionId}`);
}

/** Modifie une exigence (obligatoire ou non, importance) puis recalcule le classement. */
export async function modifierExigence(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  const missionId = String(formData.get("mission_id"));
  const competenceId = String(formData.get("competence_id"));
  const action = String(formData.get("action"));
  if (action === "retirer") {
    await supabase.from("mission_competences").delete().match({ mission_id: missionId, competence_id: competenceId });
  } else if (action === "obligatoire") {
    await supabase.from("mission_competences").update({ obligatoire: formData.get("valeur") === "true" })
      .match({ mission_id: missionId, competence_id: competenceId });
  } else if (action === "importance") {
    const importance = Math.min(3, Math.max(1, Number(formData.get("valeur"))));
    await supabase.from("mission_competences").update({ importance }).match({ mission_id: missionId, competence_id: competenceId });
  }
  await recalculerApres(supabase, missionId);
  revalidatePath(`/missions/${missionId}`);
}

export async function changerStatutMission(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  const missionId = String(formData.get("mission_id"));
  const statut = String(formData.get("statut"));
  if (!STATUTS_MISSION.includes(statut as (typeof STATUTS_MISSION)[number])) return;
  await supabase.from("missions").update({ statut }).eq("id", missionId);
  await recalculerApres(supabase, missionId);
  updateTag("accueil");
  revalidatePath(`/missions/${missionId}`);
  revalidatePath("/missions");
}

/** Ajoute un consultant au suivi de la mission, ou change le statut de sa proposition. */
export async function suivreProposition(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const missionId = String(formData.get("mission_id"));
  const consultantId = String(formData.get("consultant_id"));
  const statut = String(formData.get("statut") ?? "");
  if (!STATUTS_PROPOSITION.includes(statut as (typeof STATUTS_PROPOSITION)[number])) return;
  const score = formData.get("score") ? Number(formData.get("score")) : null;
  // Mise à jour directe si le profil est déjà suivi (cas le plus courant) ; sinon création, avec le détail du score
  // relu dans le classement rangé. Contact et journal écrits après la réponse : le bouton répond tout de suite.
  const { data: maj } = await supabase.from("propositions").update({ statut }).match({ mission_id: missionId, consultant_id: consultantId }).select("id");
  if (!maj?.length) {
    const { data: rang } = await supabase.from("classements_mission").select("top").eq("mission_id", missionId).maybeSingle();
    const detail = ((rang?.top ?? []) as { consultant_id: string; resultat: unknown }[]).find((l) => l.consultant_id === consultantId)?.resultat;
    await supabase.from("propositions").insert({ mission_id: missionId, consultant_id: consultantId, statut, score, detail_score: detail ?? {} });
  }
  after(async () => {
    await Promise.all([
      supabase.from("consultants").update({ dernier_contact_le: new Date().toISOString() }).eq("id", consultantId),
      supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", consultant_id: consultantId, details: { proposition: { mission_id: missionId, statut } } }),
    ]);
  });
  revalidatePath(`/missions/${missionId}`);
  revalidatePath(`/consultants/${consultantId}`);
}

/** Assigne (ou réassigne) une mission à une personne invitée. Réservé aux administrateurs (également vérifié par la base). */
export async function assignerMission(formData: FormData) {
  const { utilisateur, supabase } = await exigerAdmin();
  const missionId = String(formData.get("mission_id"));
  const responsable = String(formData.get("responsable_id") ?? "") || null;
  const { error } = await supabase.from("missions").update({ responsable_id: responsable }).eq("id", missionId);
  if (error) throw new Error(error.message);
  await supabase.from("journal_acces").insert({
    utilisateur_id: utilisateur.id, action: "modification", consultant_id: null, details: { mission_assignee: { mission_id: missionId, responsable_id: responsable } },
  });
  revalidatePath(`/missions/${missionId}`);
  revalidatePath("/missions");
  updateTag("accueil");
  revalidatePath("/");
}

/** Exigence modifiée depuis l'écran de la mission (interrupteur, importance, retrait), sans rechargement de formulaire. */
export async function modifierExigenceDirect(missionId: string, competenceId: string, action: "obligatoire" | "importance" | "retirer", valeur?: string) {
  const f = new FormData();
  f.set("mission_id", missionId);
  f.set("competence_id", competenceId);
  f.set("action", action);
  if (valeur !== undefined) f.set("valeur", valeur);
  await modifierExigence(f);
}

/** Ajoute une compétence à une mission (souhaitée, importante). */
export async function ajouterExigence(missionId: string, nom: string) {
  const { supabase } = await exigerUtilisateur();
  const n = nom.trim().slice(0, 100);
  if (!n) return;
  const correspondance = await resoudreCompetences(supabase, [n]);
  for (const id of correspondance.get(n) ?? []) {
    await supabase.from("mission_competences").upsert({ mission_id: missionId, competence_id: id, obligatoire: false, importance: 2 }, { onConflict: "mission_id,competence_id", ignoreDuplicates: true });
  }
  await recalculerApres(supabase, missionId);
  revalidatePath(`/missions/${missionId}`);
}

export interface EtatGestionMission { erreur?: string; message?: string }

/**
 * Modifie une mission créée dans l'outil (intitulé, client, lieu, description).
 * Les missions Trello se modifient dans Trello : l'outil les relit toutes les heures (sinon la modification serait écrasée).
 */
export async function modifierMission(_e: EtatGestionMission, formData: FormData): Promise<EtatGestionMission> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const id = String(formData.get("mission_id"));
  const { data: m } = await supabase.from("missions").select("id, trello_carte_id").eq("id", id).maybeSingle();
  if (!m) return { erreur: "Mission introuvable." };
  if (m.trello_carte_id) return { erreur: "Mission Trello : modifiez-la dans Trello, l'outil suit dans l'heure (ou « Actualiser depuis Trello »)." };
  const texte = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const intitule = texte("intitule", 200);
  if (!intitule) return { erreur: "L'intitulé est obligatoire." };
  const { error } = await supabase.from("missions").update({
    intitule, client: texte("client", 120) || null, localisation: texte("localisation", 200) || null,
    texte_besoin: texte("texte_besoin", 30_000) || intitule,
  }).eq("id", id);
  if (error) return { erreur: "Enregistrement impossible : réessayez." };
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", details: { mission: id, intitule } });
  updateTag("accueil");
  revalidatePath(`/missions/${id}`);
  revalidatePath("/missions");
  return { message: "Mission enregistrée ✓" };
}

/**
 * Supprime une mission (administrateurs, confirmation « SUPPRIMER ») : son suivi des candidats est supprimé avec elle.
 * Mission Trello : la carte n'est plus jamais réimportée (pensez à l'archiver dans Trello).
 */
export async function supprimerMission(_e: EtatGestionMission, formData: FormData): Promise<EtatGestionMission> {
  const { utilisateur, supabase } = await exigerAdmin();
  const id = String(formData.get("mission_id"));
  if (String(formData.get("confirmation") ?? "").trim().toUpperCase() !== "SUPPRIMER") return { erreur: "Saisissez SUPPRIMER pour confirmer." };
  const { data: m } = await supabase.from("missions").select("id, intitule, client, trello_carte_id").eq("id", id).maybeSingle();
  if (!m) return { erreur: "Mission introuvable." };
  if (m.trello_carte_id) {
    const { data: r } = await supabase.from("reglages").select("valeur").eq("cle", "trello_cartes_supprimees").maybeSingle();
    const liste = Array.isArray(r?.valeur) ? (r!.valeur as string[]) : [];
    await supabase.from("reglages").upsert({ cle: "trello_cartes_supprimees", valeur: [...new Set([...liste, m.trello_carte_id])], updated_at: new Date().toISOString() });
  }
  const { error } = await supabase.from("missions").delete().eq("id", id);
  if (error) return { erreur: "Suppression impossible : réessayez." };
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", details: { suppression_mission: `${m.intitule}${m.client ? ` · ${m.client}` : ""}`, trello: !!m.trello_carte_id } });
  updateTag("accueil");
  revalidatePath("/missions");
  redirect("/missions");
}

/** Bouton « Recalculer » de l'écran de la mission : le classement est refait en arrière-plan (l'ancien reste affiché). */
export async function recalculerMission(missionId: string) {
  const { supabase } = await exigerUtilisateur();
  await recalculerApres(supabase, missionId);
  revalidatePath(`/missions/${missionId}`);
}

/**
 * Matching v2 : critères de la mission corrigés par l'équipe. Format d'une ligne : « libellé = synonyme, synonyme ».
 * 1re ligne = le métier ; lignes suivantes = critères obligatoires (3 au plus). Texte vide = retour aux critères lus par l'IA.
 */
export async function enregistrerCriteres(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const missionId = String(formData.get("mission_id"));
  const lignes = String(formData.get("criteres") ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 4);
  const lire = (l: string) => {
    const [libelle, reste = ""] = l.split("=");
    return { libelle: libelle.trim().slice(0, 80), synonymes: reste.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 12) };
  };
  if (!lignes.length) {
    await supabase.from("missions").update({ criteres_par_equipe: false, criteres_texte: null }).eq("id", missionId);
  } else {
    const [metier, ...autres] = lignes.map(lire);
    const criteres = { metier, obligatoires: autres.filter((o) => o.libelle).map((o) => ({ critere: o.libelle, synonymes: o.synonymes })), souhaites: [] as string[] };
    const { data: avant } = await supabase.from("missions").select("criteres_matching").eq("id", missionId).maybeSingle();
    criteres.souhaites = ((avant?.criteres_matching as { souhaites?: string[] } | null)?.souhaites ?? []);
    await supabase.from("missions").update({ criteres_matching: criteres, criteres_par_equipe: true }).eq("id", missionId);
  }
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", consultant_id: null, details: { criteres_mission: missionId } });
  await recalculerMission(missionId);
  revalidatePath(`/missions/${missionId}`);
}

/**
 * Retour de l'équipe sur un profil pour une mission (23/11/2026) : « bon profil » ou « pas pour cette mission ».
 * Un second clic sur le même choix l'annule. Sert à mesurer et régler le matching ; aucune action extérieure.
 */
export async function donnerRetourMatching(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const missionId = String(formData.get("mission_id"));
  const consultantId = String(formData.get("consultant_id"));
  const avis = String(formData.get("avis"));
  if (avis !== "bon" && avis !== "pas") return;
  const { data: deja } = await supabase.from("retours_matching").select("avis").match({ mission_id: missionId, consultant_id: consultantId }).maybeSingle();
  if (deja?.avis === avis) await supabase.from("retours_matching").delete().match({ mission_id: missionId, consultant_id: consultantId });
  else await supabase.from("retours_matching").upsert({ mission_id: missionId, consultant_id: consultantId, avis, par: utilisateur.id, updated_at: new Date().toISOString() });
  revalidatePath(`/missions/${missionId}`);
}

/** Date limite pour positionner quelqu'un, saisie par l'équipe quand Trello ne la donne pas (29/11/2026) ; jamais remplacée ensuite par Trello. */
export async function fixerDateLimite(missionId: string, date: string): Promise<{ ok: boolean }> {
  const { supabase } = await exigerUtilisateur();
  if (!/^[0-9a-f-]{36}$/i.test(missionId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false };
  const { error } = await supabase.from("missions").update({ date_limite: date, date_limite_source: "equipe" }).eq("id", missionId);
  revalidatePath(`/missions/${missionId}`);
  revalidatePath("/missions");
  return { ok: !error };
}
