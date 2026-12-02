import { calculerTrigramme } from "@/lib/metier/trigramme";
import { normaliserTelephone } from "@/lib/metier/telephone";
import { normaliserEmail } from "@/lib/metier/dedoublonnage";
import { STATUTS_FICHE } from "@/lib/metier/statuts";

const STATUTS: string[] = [...STATUTS_FICHE];

/** Fiche telle qu'enregistrée avant la modification (champs lus par l'écran de la fiche). */
export type FicheAvant = { prenom: string; nom: string; trigramme: string; statut: string; telephone_e164: string | null; telephone_brut: string | null; email: string | null } & Record<string, unknown>;

/**
 * Règle unique d'enregistrement d'une fiche (30/11/2026, testée dans tests/consultants-enregistrement.test.ts) :
 * une case envoyée vide n'efface JAMAIS une valeur existante, sauf si la personne l'a vidée volontairement (« effacer ») ;
 * le nom ne peut pas être vidé ; le trigramme calculé suit le nom ; le téléphone est normalisé (+33) ; l'email aussi.
 * Renvoie la fiche à enregistrer et la liste des changements (vide = rien à enregistrer).
 */
export function calculerChangementsFiche(avant: FicheAvant, lire: (champ: string) => string | null, effacer: Set<string>): {
  apres: Record<string, unknown>; modifications: Record<string, { avant: unknown; apres: unknown }>;
} {
  const brut = (k: string) => {
    const v = String(lire(k) ?? "").trim();
    return v === "" ? null : v;
  };
  // Case vide non vidée volontairement : la valeur enregistrée est gardée.
  const texte = (k: string, actuel?: unknown) => brut(k) ?? (effacer.has(k) ? null : (actuel === undefined ? (avant as unknown as Record<string, unknown>)[k] ?? null : actuel) as string | null);
  const tel = normaliserTelephone(brut("telephone"));
  const statut = String(lire("statut"));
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
    const a = (avant as unknown as Record<string, unknown>)[k] ?? null;
    if (String(a ?? "") !== String(v ?? "")) modifications[k] = { avant: a, apres: v };
  }

  return { apres, modifications };
}
