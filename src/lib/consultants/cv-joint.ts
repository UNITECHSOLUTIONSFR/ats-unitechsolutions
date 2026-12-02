import "server-only";
import { randomUUID } from "node:crypto";
import { extraireProfilCV, type ProfilCV, type UsageIA } from "@/lib/ai";
import { enregistrerUsages, etatBudgetMois } from "@/lib/ai/journal";
import { enregistrerProfil } from "@/lib/analyse-cv/enregistrement";
import { deposerCVRecu } from "@/lib/sharepoint/depot";
import { resoudreCompetences } from "@/lib/metier/competences";
import { empreinteSHA256, extraireTexte } from "@/lib/sharepoint";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";

const EXTENSIONS = ["pdf", "docx", "doc"];

export interface LectureCV {
  nom: string;
  contenu: Buffer;
  texte: string;
  extractible: boolean;
  profil: ProfilCV | null;
  modele: string | null;
  linkedin: string | null;
  avertissement: string | null;
}

/**
 * Lit un CV joint (une seule fois) : texte extrait, puis fiche structurée par l'IA (identité, poste, expérience, compétences ; ≈ 0,005 $).
 * Sert à remplir les champs laissés vides du formulaire, puis à enregistrer les compétences.
 */
/** Fichier refusé (format ou taille) : message, sinon null. Vérifié avant toute lecture. */
export function refusFichierCV(fichier: File, sansLimiteTaille = false): string | null {
  const ext = fichier.name.toLowerCase().split(".").pop() ?? "";
  if (!EXTENSIONS.includes(ext)) return "CV refusé : formats acceptés PDF ou Word.";
  // Limite de taille levée le 25/11/2026 (décision de l'utilisatrice) pour les CV que le serveur télécharge lui-même
  // (Collective) ; les CV envoyés depuis le navigateur restent limités par l'hébergeur tant que l'envoi direct n'est pas fait.
  if (!sansLimiteTaille && fichier.size > 4 * 1024 * 1024) return "CV refusé : 4 Mo au maximum.";
  return null;
}

/** sansIA : le CV est enregistré sans lecture par l'IA (lue plus tard en lot, ou pas du tout). */
export async function lireCVJoint(fichier: File, sansIA = false, sansLimiteTaille = false): Promise<LectureCV | { erreur: string }> {
  const refus = refusFichierCV(fichier, sansLimiteTaille);
  if (refus) return { erreur: refus };
  const contenu = Buffer.from(await fichier.arrayBuffer());
  const extrait = await extraireTexte(contenu, fichier.name).catch(() => ({ texte: "", extractible: false }));
  const linkedin = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+/i.exec(extrait.texte)?.[0] ?? null;
  const base = { nom: fichier.name, contenu, texte: extrait.texte, extractible: extrait.extractible, linkedin, profil: null, modele: null };
  if (!extrait.extractible) return { ...base, avertissement: "CV enregistré, mais illisible (scanné ?) : champs et compétences non remplis." };
  if (sansIA) return { ...base, avertissement: null };
  if ((await etatBudgetMois()).depasse) return { ...base, avertissement: "CV enregistré ; lecture par l'IA reportée (plafond du mois atteint)." };
  let usages: UsageIA[] = [];
  try {
    const r = await extraireProfilCV(extrait.texte);
    usages = r.usages;
    return { ...base, profil: r.donnees, modele: r.modele, avertissement: null };
  } catch (e) {
    usages = (e as { usages?: UsageIA[] }).usages ?? [];
    return { ...base, avertissement: "CV bien enregistré ✓ (il est sur la fiche et dans SharePoint). L'IA n'a pas réussi à en tirer les informations : complétez les champs vides à la main." };
  } finally {
    await enregistrerUsages(usages, `cv-manuel:${fichier.name.slice(0, 60)}`);
  }
}

/** Enregistre le CV lu sur la fiche : document, fichier rangé dans SharePoint (« Candidatures reçues »), compétences. */
export interface OptionsCV {
  /** Dépôt dans SharePoint (dossier métier) : oui par défaut ; non pour les CV Collective tant que l'utilisatrice ne l'a pas validé. */
  deposer?: boolean;
  /** Lien du fichier quand il n'est pas déposé dans SharePoint (ex. PDF chez Collective). */
  urlWeb?: string | null;
  /** Pas de lecture par l'IA au moment de l'enregistrement. */
  sansIA?: boolean;
  /** Traitement par lots : la liste de l'écran Consultants est mise à jour une fois à la fin, pas après chaque CV. */
  sansProjection?: boolean;
  /** Origine du document (ex. « collective ») et identifiant unique (jamais deux fois le même CV). */
  origine?: string;
  identifiant?: string;
}

export async function enregistrerCVJoint(consultantId: string, lecture: LectureCV, personne: { prenom: string; nom: string }, options: OptionsCV = {}): Promise<string | null> {
  const admin = clientSupabaseAdmin();
  const maintenant = new Date().toISOString();
  const { data: doc, error } = await admin.from("documents").insert({
    consultant_id: consultantId, type: "word_nominatif", sharepoint_drive_id: options.origine ?? "boite:manuel", sharepoint_item_id: options.identifiant ?? `manuel/${randomUUID()}`,
    nom_fichier: lecture.nom, empreinte_sha256: empreinteSHA256(lecture.contenu), texte_extrait: lecture.texte || null, url_web: options.urlWeb ?? null,
    texte_extractible: lecture.extractible, modifie_sharepoint_le: maintenant, statut_association: "non_traite",
  }).select("id").single();
  if (error || !doc) return "Le CV n'a pas pu être enregistré.";
  if (options.deposer !== false) await deposerCVRecu(admin, doc.id, lecture.contenu, lecture.nom, personne, maintenant).catch(() => undefined);
  if (lecture.profil && lecture.modele) {
    const correspondance = await resoudreCompetences(admin, lecture.profil.competences.map((c) => c.nom));
    await enregistrerProfil(admin, consultantId, doc.id, lecture.profil, lecture.modele, correspondance);
  }
  return lecture.avertissement;
}
