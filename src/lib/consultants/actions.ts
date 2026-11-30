"use server";

import { revalidatePath } from "next/cache";
import { invaliderTableau } from "@/lib/tableau/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { calculerTrigramme } from "@/lib/metier/trigramme";
import { exigerUtilisateur } from "@/lib/acces";
import { normaliserTelephone } from "@/lib/metier/telephone";
import { normaliserEmail } from "@/lib/metier/dedoublonnage";
import { enregistrerCVJoint, lireCVJoint, refusFichierCV } from "./cv-joint";
import { lireCVEnArrierePlan } from "./cv-arriere-plan";
import { STATUTS_FICHE } from "./statuts";

const STATUTS: string[] = [...STATUTS_FICHE];

/**
 * Modifie une fiche depuis l'interface, en gardant l'historique et la trace dans le journal d'accès.
 * Règle du 30/11/2026 : une case envoyée vide n'efface JAMAIS une valeur existante, sauf si la personne l'a vidée
 * volontairement (confirmée dans la page, champ « effacer ») ; la réponse dit ce qui a été enregistré.
 */
export async function modifierConsultant(formData: FormData): Promise<{ ok: boolean; message: string }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const id = String(formData.get("id"));
  const CHAMPS_FICHE = "prenom, nom, trigramme, intitule_poste, disponibilite, disponible_le, telephone_e164, telephone_brut, email, email_2, localisation, mobilite, statut, notes, experience, tjm_salaire, linkedin, cv_lien, commentaire_email, statut_motif, mission_client, mission_fin";
  const [{ data: avant }, { data: profilAvant }, { data: compsAvant }] = await Promise.all([
    supabase.from("consultants").select(CHAMPS_FICHE).eq("id", id).maybeSingle(),
    supabase.from("profils").select("annees_experience, seniorite, resume").eq("consultant_id", id).maybeSingle(),
    supabase.from("consultant_competences").select("competence_id, competences(nom_canonique)").eq("consultant_id", id),
  ]);
  if (!avant) return { ok: false, message: "Fiche introuvable." };

  const effacer = new Set(formData.getAll("effacer").map(String));
  const brut = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? null : v;
  };
  // Case vide non vidée volontairement : la valeur enregistrée est gardée.
  const texte = (k: string, actuel?: unknown) => brut(k) ?? (effacer.has(k) ? null : (actuel === undefined ? (avant as Record<string, unknown>)[k] ?? null : actuel) as string | null);
  const tel = normaliserTelephone(brut("telephone"));
  const statut = String(formData.get("statut"));
  // Prénom et nom : le nom ne peut pas être vidé. Trigramme : celui saisi, sinon recalculé s'il était calculé
  // (un trigramme repris de l'Excel est gardé tant qu'on ne le change pas).
  const prenom = texte("prenom") ?? avant.prenom;
  const nom = texte("nom") ?? avant.nom;
  const trigrammeAuto = avant.trigramme === calculerTrigramme(avant.prenom, avant.nom);
  const trigrammeSaisi = texte("trigramme")?.toUpperCase().slice(0, 6) ?? null;
  const apres: Record<string, unknown> = {
    prenom, nom,
    trigramme: trigrammeSaisi && trigrammeSaisi !== avant.trigramme ? trigrammeSaisi : trigrammeAuto ? calculerTrigramme(prenom, nom) : avant.trigramme,
    intitule_poste: texte("intitule_poste"),
    disponibilite: texte("disponibilite"),
    disponible_le: texte("disponible_le"),
    telephone_e164: tel.e164 ?? (tel.statut === "vide" ? (effacer.has("telephone") ? null : avant.telephone_e164) : avant.telephone_e164),
    telephone_brut: tel.e164 ? null : tel.statut === "vide" ? (effacer.has("telephone") ? null : avant.telephone_brut) : brut("telephone"),
    email: normaliserEmail(brut("email")) ?? (brut("email") ? avant.email : effacer.has("email") ? null : avant.email),
    email_2: normaliserEmail(texte("email_2")) ?? texte("email_2"),
    localisation: texte("localisation"),
    mobilite: texte("mobilite"),
    statut: STATUTS.includes(statut) ? statut : avant.statut,
    notes: texte("notes"),
    experience: texte("experience"),
    tjm_salaire: texte("tjm_salaire"),
    linkedin: texte("linkedin"),
    cv_lien: texte("cv_lien"),
    commentaire_email: texte("commentaire_email"),
    // Détails du statut (26/11/2026) : gardés seulement pour le statut concerné.
    mission_client: ["en_mission_unitech", "en_mission_ailleurs"].includes(statut) ? texte("mission_client") : null,
    mission_fin: ["en_mission_unitech", "en_mission_ailleurs"].includes(statut) && /^\d{4}-\d{2}-\d{2}$/.test(texte("mission_fin") ?? "") ? texte("mission_fin") : null,
    statut_motif: statut === "ne_pas_contacter" ? texte("statut_motif") : null,
  };

  const modifications: Record<string, { avant: unknown; apres: unknown }> = {};
  for (const [k, v] of Object.entries(apres)) {
    const a = (avant as Record<string, unknown>)[k] ?? null;
    if (String(a ?? "") !== String(v ?? "")) modifications[k] = { avant: a, apres: v };
  }

  // Profil du CV (expérience, séniorité, résumé, compétences) : modifiable aussi.
  const pa = (profilAvant ?? {}) as Record<string, unknown>;
  const annees = texte("annees_experience", pa.annees_experience == null ? null : String(pa.annees_experience));
  const seniorite = texte("seniorite", pa.seniorite ?? null);
  const profil = {
    annees_experience: annees === null ? null : Math.max(0, Math.min(60, Number(String(annees).replace(",", ".")) || 0)),
    seniorite: ["junior", "confirme", "senior", "expert"].includes(seniorite ?? "") ? seniorite : null,
    resume: texte("resume", pa.resume ?? null),
  };
  for (const [k, v] of Object.entries(profil)) {
    const a = (profilAvant as Record<string, unknown> | null)?.[k] ?? null;
    if (String(a ?? "") !== String(v ?? "")) modifications[`profil.${k}`] = { avant: a, apres: v };
  }
  const nomsAvant = ((compsAvant ?? []) as unknown as { competence_id: string; competences: { nom_canonique: string } | null }[]);
  const saisieCompetences = formData.get("competences");
  const nomsApres = saisieCompetences === null || (String(saisieCompetences).trim() === "" && !effacer.has("competences")) ? null : [...new Set(String(saisieCompetences).split(/[,;\n]/).map((n) => n.trim()).filter(Boolean))].slice(0, 80);
  const listeAvant = nomsAvant.map((c) => c.competences?.nom_canonique ?? "").filter(Boolean);
  const competencesChangees = nomsApres !== null && [...nomsApres].sort().join("|").toLowerCase() !== [...listeAvant].sort().join("|").toLowerCase();
  if (competencesChangees) modifications.competences = { avant: listeAvant, apres: nomsApres };

  // Colonnes du fichier de suivi sans champ dédié (« col:<titre> »).
  const libres: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("col:")) continue;
    const entete = k.slice(4), valeur = String(v).trim();
    if (!valeur && !effacer.has(k)) continue; // case vide non vidée volontairement : gardée
    if (formData.get(`avant:${entete}`) !== valeur) libres[entete] = valeur;
  }
  for (const [e, v] of Object.entries(libres)) modifications[`colonne.${e}`] = { avant: formData.get(`avant:${e}`), apres: v };
  if (!Object.keys(modifications).length) return { ok: true, message: "Aucun changement : rien n'a été modifié." };
  if (modifications.disponibilite || modifications.disponible_le) apres.disponibilite_maj_le = new Date().toISOString();

  const { error } = await supabase.from("consultants").update(apres).eq("id", id);
  if (error) {
    // Jamais de page d'erreur : la fiche se réaffiche avec un message clair (et un lien vers la fiche en double s'il y en a une).
    if (error.message.includes("consultants_email_unique")) {
      const { data: autre } = await supabase.from("consultants").select("id, prenom, nom").eq("email", String(apres.email)).neq("id", id).maybeSingle();
      const qui = autre ? `${autre.prenom === "—" ? "" : autre.prenom} ${autre.nom}`.trim() : "une autre fiche";
      redirect(`/consultants/${id}?erreur=${encodeURIComponent(`Rien n'a été enregistré : l'email ${String(apres.email)} appartient déjà à la fiche ${qui}. Ouvrez-la ou fusionnez les deux fiches.`)}${autre ? `&doublon=${autre.id}` : ""}`);
    }
    console.error("Modification de fiche :", error.message);
    redirect(`/consultants/${id}?erreur=${encodeURIComponent("Rien n'a été enregistré : la base a refusé la modification. Vérifiez les champs (dates, email) et réessayez.")}`);
  }
  if (Object.keys(modifications).some((k) => k.startsWith("profil."))) {
    if (profilAvant) await supabase.from("profils").update(profil).eq("consultant_id", id);
    else await supabase.from("profils").insert({ consultant_id: id, ...profil, secteurs: [], langues: [], certifications: [] });
  }
  if (competencesChangees && nomsApres) {
    const { resoudreCompetences } = await import("@/lib/matching/competences");
    const correspondance = await resoudreCompetences(supabase, nomsApres);
    const ids = new Set([...correspondance.values()].flat());
    const aRetirer = nomsAvant.map((c) => c.competence_id).filter((c) => !ids.has(c));
    if (aRetirer.length) await supabase.from("consultant_competences").delete().eq("consultant_id", id).in("competence_id", aRetirer);
    const existants = new Set(nomsAvant.map((c) => c.competence_id));
    const aAjouter = [...ids].filter((c) => !existants.has(c));
    if (aAjouter.length) await supabase.from("consultant_competences").insert(aAjouter.map((competence_id) => ({ consultant_id: id, competence_id })));
  }
  // La fiche, le profil et les compétences sont enregistrés : la réponse part tout de suite. Le reste se fait juste après
  // (audit du 19/11/2026 : « Enregistrer » attendait tout, 1,8 s d'habitude et jusqu'à 6,6 s).
  const { clientSupabaseAdmin } = await import("@/lib/supabase/admin");
  const { renommerFichiers, repercuterFiche } = await import("./propagation");
  const { after } = await import("next/server");
  const admin = clientSupabaseAdmin();
  // Historique de la fiche : écrit tout de suite (il s'affiche sur la fiche qui se réaffiche).
  await supabase.from("consultants_historique").insert({ consultant_id: id, source: "interface", modifications, par: utilisateur.id });
  after(async () => {
    try {
      await admin.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", consultant_id: id, details: { champs: Object.keys(modifications) } });
      // Répercussion partout : ligne du tableau et Excel d'origine (cette nuit, en remplaçant la case), puis écran Consultants.
      await repercuterFiche(admin, id, { ...avant, ...apres }, Object.keys(modifications), libres);
      const { actualiserProjectionConsultants } = await import("@/lib/tableau/projection");
      await actualiserProjectionConsultants([id], admin).catch(() => undefined);
    } catch (e) {
      console.error("Suite de l'enregistrement de la fiche :", (e as Error).message);
    }
  });
  // Nom ou trigramme changé : fichiers SharePoint renommés (quelques secondes, après la réponse).
  if (modifications.prenom || modifications.nom || modifications.trigramme) {
    after(() => renommerFichiers(id, { prenom: avant.prenom, nom: avant.nom, trigramme: avant.trigramme }, { prenom: String(apres.prenom), nom: String(apres.nom), trigramme: String(apres.trigramme) })
      .then((j) => { if (j.length) return admin.from("consultants_historique").insert({ consultant_id: id, source: "interface", modifications: { fichiers: { avant: null, apres: j } }, par: utilisateur.id }).then(() => undefined); })
      .catch((e) => console.error("Renommage des fichiers :", (e as Error).message)));
  }
  // Matching dans les deux sens : la fiche modifiée est comparée aux missions ouvertes (après la réponse).
  if (Object.keys(modifications).some((k) => ["intitule_poste", "competences", "profil.resume", "profil.annees_experience", "profil.seniorite", "localisation", "notes"].includes(k))) {
    const { evaluerProfilApres } = await import("@/lib/matching/profil");
    evaluerProfilApres(id);
  }
  revalidatePath(`/consultants/${id}`);
  revalidatePath("/consultants");
  const n = Object.keys(modifications).length;
  return { ok: true, message: `Fiche enregistrée ✓ (${n} changement${n > 1 ? "s" : ""})` };
}

export interface EtatCreation { erreur?: string; doublon?: { id: string; nom: string } }

/** Crée une fiche à la main. Elle apparaît dans l'écran Consultants et sera ajoutée au fichier Excel la nuit suivante. */
export async function creerConsultant(_e: EtatCreation, formData: FormData): Promise<EtatCreation> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const saisi = (k: string) => String(formData.get(k) ?? "").trim() || null;
  // CV joint : lu d'abord ; les champs laissés vides sont remplis à partir du CV (ce que l'équipe a saisi est prioritaire).
  const fichier = formData.get("cv");
  const avecCV = fichier instanceof File && fichier.size > 0;
  if (avecCV) { const refus = refusFichierCV(fichier); if (refus) return { erreur: refus }; }
  // Nom saisi : la fiche est créée tout de suite et l'IA lit le CV en arrière-plan (la fiche se complète seule).
  // Sans nom saisi, il faut attendre la lecture du CV pour connaître le nom.
  const enArrierePlan = avecCV && !!saisi("nom");
  const lecture = avecCV && !enArrierePlan ? await lireCVJoint(fichier) : null;
  if (lecture && "erreur" in lecture) return { erreur: lecture.erreur };
  const p = lecture?.profil;
  const duCV: Record<string, string | null> = {
    prenom: p?.prenom ?? null, nom: p?.nom ?? null, email: p?.email ?? null, telephone: p?.telephone ?? null,
    intitule_poste: p?.intitule_poste ?? null, localisation: p?.localisation ?? null,
    experience: p?.annees_experience ? `${p.annees_experience} ans` : null, linkedin: lecture?.linkedin ?? null,
  };
  const texte = (k: string) => saisi(k) ?? duCV[k] ?? null;
  const prenom = texte("prenom"), nom = texte("nom");
  if (!nom) return { erreur: lecture ? "Le nom n'a pas été trouvé dans le CV : saisissez-le." : "Le nom est obligatoire (ou joignez le CV)." };
  const email = normaliserEmail(texte("email"));
  if (texte("email") && !email) return { erreur: "Email invalide." };
  const tel = normaliserTelephone(texte("telephone"));
  // Dédoublonnage : jamais de seconde fiche pour la même personne.
  // La fiche existante est nommée, avec un lien. Si c'est la même personne qui vient de la créer (double envoi après une
  // réponse lente), on ouvre simplement la fiche déjà créée au lieu d'afficher une erreur (retour d'utilisation du 19/11/2026).
  const existante = async (champ: "email" | "telephone_e164", valeur: string, quoi: string): Promise<EtatCreation | null> => {
    const { data } = await supabase.from("consultants").select("id, prenom, nom, created_at").eq(champ, valeur).limit(1).maybeSingle();
    if (!data) return null;
    // Journal lu par le serveur (un recruteur ne peut pas lire le journal lui-même).
    const { clientSupabaseAdmin } = await import("@/lib/supabase/admin");
    const { data: creeParMoi } = await clientSupabaseAdmin().from("journal_acces").select("id").eq("utilisateur_id", utilisateur.id).eq("action", "creation")
      .eq("consultant_id", data.id).gte("created_at", new Date(Date.now() - 3 * 60_000).toISOString()).limit(1);
    if (creeParMoi?.length) redirect(`/consultants/${data.id}`);
    const qui = `${data.prenom === "—" ? "" : data.prenom} ${data.nom}`.trim();
    return { erreur: `Une fiche existe déjà avec ${quoi} : ${qui}. Ouvrez-la pour la compléter ou y ajouter le CV.`, doublon: { id: data.id as string, nom: qui } };
  };
  // Vitesse (30/11/2026) : les deux contrôles de doublon en même temps (l'email reste prioritaire dans le message).
  const [parEmail, parTel] = await Promise.all([
    email ? existante("email", email, "cet email") : null,
    tel.e164 ? existante("telephone_e164", tel.e164, "ce téléphone") : null,
  ]);
  if (parEmail) return parEmail;
  if (parTel) return parTel;
  // Trigramme : celui saisi (lettres, 4 au plus), sinon calculé ; date de mise à jour : celle saisie, sinon aujourd'hui si une disponibilité est donnée.
  const trigrammeSaisi = (texte("trigramme") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
  const dateMaj = /^\d{4}-\d{2}-\d{2}$/.test(texte("date_maj") ?? "") ? new Date(`${texte("date_maj")}T12:00:00Z`).toISOString() : null;
  const statut = ["candidat", "consultant", "inactif"].includes(texte("statut") ?? "") ? texte("statut") : "candidat";
  const linkedin = texte("linkedin");
  const { data: cree, error } = await supabase.from("consultants").insert({
    prenom: prenom ?? "—", nom, trigramme: trigrammeSaisi || calculerTrigramme(prenom ?? "", nom), email, telephone_e164: tel.e164,
    telephone_brut: tel.statut === "invalide" ? tel.brut : null, intitule_poste: texte("intitule_poste"),
    experience: texte("experience"), tjm_salaire: texte("tjm_salaire"),
    disponibilite: texte("disponibilite"), disponibilite_maj_le: dateMaj ?? (texte("disponibilite") ? new Date().toISOString() : null),
    localisation: texte("localisation"), linkedin: linkedin && /^https?:\/\//i.test(linkedin) ? linkedin : linkedin ? `https://${linkedin}` : null,
    notes: texte("notes"), source: "manuel", statut,
  }).select("id").single();
  if (error || !cree) return { erreur: error?.message ?? "Fiche non créée." };
  // Journal écrit juste après la réponse (la fiche s'ouvre sans l'attendre).
  const journal = { utilisateur_id: utilisateur.id, action: "creation", consultant_id: cree.id, details: { cv_joint: avecCV ? (fichier as File).name.slice(0, 120) : null } };
  // Écrit par le serveur (clé de service) : après la réponse, la session de la personne n'est plus disponible
  // (30/11/2026 : l'écriture avec sa session échouait sans bruit, l'écran d'activité ne voyait plus aucun ajout).
  after(async () => {
    const { clientSupabaseAdmin } = await import("@/lib/supabase/admin");
    const { error } = await clientSupabaseAdmin().from("journal_acces").insert(journal);
    if (error) console.error("Journal de création :", error.message);
  });
  // CV joint : rangé dans SharePoint, compétences enregistrées (lecture déjà faite) ; la fiche sort dans la recherche et le matching.
  if (enArrierePlan) await lireCVEnArrierePlan(cree.id, fichier as File, utilisateur.id);
  const avertissement = lecture ? await enregistrerCVJoint(cree.id, lecture, { prenom: prenom ?? "—", nom }) : null;
  invaliderTableau([cree.id]);
  revalidatePath("/consultants");
  // Nouvelle fiche : comparée tout de suite aux missions ouvertes (matching dans les deux sens).
  const { evaluerProfilApres } = await import("@/lib/matching/profil");
  evaluerProfilApres(cree.id);
  redirect(`/consultants/${cree.id}${avertissement ? `?cv=${encodeURIComponent(avertissement)}` : ""}`);
}

/** Fusionne deux fiches d'une même personne (administrateurs). La fiche « gardée » reçoit les valeurs choisies et tout le reste. */
export async function fusionnerFiches(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  if (utilisateur.role !== "admin") throw new Error("Fusion réservée aux administrateurs.");
  const garde = String(formData.get("garde")), supprime = String(formData.get("supprime"));
  const { data: g } = await supabase.from("consultants").select("*").eq("id", garde).maybeSingle();
  if (!g) throw new Error("Fiche introuvable.");
  // Valeur finale de chaque champ (choisie ou saisie) ; seuls les champs qui changent sur la fiche gardée sont envoyés.
  const valeurs: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("final:")) continue;
    const champ = k.slice(6);
    let val: string | null = String(v).trim() || null;
    if (champ === "telephone_e164") {
      const t = normaliserTelephone(val);
      if (t.statut === "vide") val = null;
      else if (t.e164) val = t.e164;
      else { valeurs.telephone_brut = val; val = null; }
    }
    if ((champ === "email" || champ === "email_2") && val) val = normaliserEmail(val) ?? val;
    if (champ === "trigramme" && val) val = val.toUpperCase().slice(0, 5);
    if (champ === "disponible_le" && val && !/^\d{4}-\d{2}-\d{2}$/.test(val)) continue;
    if (champ === "statut" && (!val || !STATUTS.includes(val))) continue;
    if (champ === "nom" && !val) continue; // le nom ne peut pas être vidé
    const actuel = g[champ] === null || g[champ] === undefined ? null : String(g[champ]).slice(0, champ === "disponible_le" ? 10 : undefined);
    if ((actuel ?? null) !== val) valeurs[champ] = val;
  }
  if (valeurs.disponibilite !== undefined || valeurs.disponible_le !== undefined) valeurs.disponibilite_maj_le = new Date().toISOString();
  const { error } = await supabase.rpc("fusionner_consultants", { p_garde: garde, p_supprime: supprime, p_valeurs: valeurs });
  if (error) throw new Error(error.message);
  revalidatePath("/alertes");
  invaliderTableau();
  revalidatePath("/consultants");
  redirect(`/consultants/${garde}`);
}

/** Ajoute une note datée sur une fiche (visible par toute l'équipe). */
export async function ajouterNote(formData: FormData): Promise<{ ok: boolean }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const consultantId = String(formData.get("consultant_id")), texte = String(formData.get("texte") ?? "").trim();
  if (!texte) return { ok: false };
  const { error } = await supabase.from("notes_consultant").insert({ consultant_id: consultantId, texte: texte.slice(0, 2000), auteur: utilisateur.id });
  await supabase.from("consultants").update({ dernier_contact_le: new Date().toISOString() }).eq("id", consultantId);
  revalidatePath(`/consultants/${consultantId}`);
  return { ok: !error };
}

export async function retirerNote(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  await supabase.from("notes_consultant").delete().eq("id", String(formData.get("id")));
  revalidatePath(`/consultants/${String(formData.get("consultant_id"))}`);
}

export interface EtatAjoutCV { erreur?: string }

/**
 * Ajoute (ou remplace) le CV d'une fiche existante : même chemin qu'à la création (lecture par l'IA, fichier rangé dans SharePoint
 * « Candidatures reçues », compétences et profil mis à jour). Les champs vides de la fiche sont complétés à partir du CV ;
 * ce que l'équipe a déjà saisi n'est jamais remplacé.
 */
export async function ajouterCVConsultant(_e: EtatAjoutCV, formData: FormData): Promise<EtatAjoutCV> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const id = String(formData.get("id"));
  const fichier = formData.get("cv");
  if (!(fichier instanceof File) || fichier.size === 0) return { erreur: "Choisissez le CV (PDF ou Word)." };
  const refus = refusFichierCV(fichier);
  if (refus) return { erreur: refus };
  const { data: c } = await supabase.from("consultants").select("id").eq("id", id).maybeSingle();
  if (!c) return { erreur: "Fiche introuvable." };
  // L'IA lit le CV en arrière-plan : la fiche s'affiche tout de suite et se complète seule (champs vides, compétences, SharePoint, matching).
  await lireCVEnArrierePlan(id, fichier, utilisateur.id);
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "modification", consultant_id: id, details: { cv_ajoute: fichier.name } });
  revalidatePath(`/consultants/${id}`);
  redirect(`/consultants/${id}`);
}

/** Type de contrat choisi depuis la fiche (historique gardé). */
export async function fixerTypeContrat(consultantId: string, valeur: string): Promise<{ ok: boolean }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const { TYPES_CONTRAT } = await import("./type-contrat");
  if (!/^[0-9a-f-]{36}$/i.test(consultantId) || !TYPES_CONTRAT.some(([k]) => k === valeur)) return { ok: false };
  const { data: avant } = await supabase.from("consultants").select("type_contrat").eq("id", consultantId).maybeSingle();
  const { error } = await supabase.from("consultants").update({ type_contrat: valeur }).eq("id", consultantId);
  if (!error) await supabase.from("consultants_historique").insert({ consultant_id: consultantId, source: "interface", par: utilisateur.id, modifications: { type_contrat: { avant: avant?.type_contrat ?? null, apres: valeur } } });
  revalidatePath(`/consultants/${consultantId}`);
  return { ok: !error };
}
