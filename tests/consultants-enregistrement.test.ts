import { describe, expect, it } from "vitest";
import { calculerChangementsFiche, type FicheAvant } from "@/lib/consultants/enregistrement";

const avant: FicheAvant = {
  prenom: "Amine", nom: "AIT OUMAJOUD", trigramme: "AAI", statut: "consultant", telephone_e164: "+33612345678", telephone_brut: null,
  email: "amine@exemple.fr", email_2: null, intitule_poste: "Chef de projet", disponibilite: "Immédiate", disponible_le: null,
  localisation: "Paris", mobilite: null, notes: "Bon contact", experience: null, tjm_salaire: "600", linkedin: null, cv_lien: null,
  commentaire_email: null, statut_motif: null, mission_client: null, mission_fin: null,
};
/** Formulaire de la fiche : chaque case envoyée telle que saisie (absente = case vide). */
const formulaire = (cases: Record<string, string>) => (k: string) => cases[k] ?? null;

describe("enregistrement d'une fiche (règle du 30/11/2026)", () => {
  it("formulaire renvoyé sans rien changer : aucun changement, rien n'est effacé", () => {
    const { modifications } = calculerChangementsFiche(avant, formulaire({ statut: "consultant" }), new Set());
    expect(modifications).toEqual({});
  });

  it("une case vide n'efface jamais une valeur existante", () => {
    const { apres, modifications } = calculerChangementsFiche(avant, formulaire({ statut: "consultant", notes: "", tjm_salaire: "", telephone: "", email: "" }), new Set());
    expect(apres.notes).toBe("Bon contact");
    expect(apres.tjm_salaire).toBe("600");
    expect(apres.telephone_e164).toBe("+33612345678");
    expect(apres.email).toBe("amine@exemple.fr");
    expect(modifications).toEqual({});
  });

  it("une case vidée volontairement (confirmée) est effacée", () => {
    const { apres, modifications } = calculerChangementsFiche(avant, formulaire({ statut: "consultant" }), new Set(["notes", "telephone"]));
    expect(apres.notes).toBeNull();
    expect(apres.telephone_e164).toBeNull();
    expect(Object.keys(modifications).sort()).toEqual(["notes", "telephone_e164"]);
  });

  it("le nom ne peut pas être vidé, même volontairement", () => {
    const { apres } = calculerChangementsFiche(avant, formulaire({ statut: "consultant" }), new Set(["nom"]));
    expect(apres.nom).toBe("AIT OUMAJOUD");
  });

  it("téléphone normalisé en +33, email en minuscules", () => {
    const { apres, modifications } = calculerChangementsFiche(avant, formulaire({ statut: "consultant", telephone: "06 98 76 54 32", email: "Amine.Nouveau@Exemple.FR" }), new Set());
    expect(apres.telephone_e164).toBe("+33698765432");
    expect(apres.email).toBe("amine.nouveau@exemple.fr");
    expect(modifications.telephone_e164).toEqual({ avant: "+33612345678", apres: "+33698765432" });
  });

  it("trigramme calculé : il suit le changement de nom ; un trigramme saisi est gardé", () => {
    expect(calculerChangementsFiche(avant, formulaire({ statut: "consultant", nom: "Benali" }), new Set()).apres.trigramme).toBe("ABE");
    expect(calculerChangementsFiche(avant, formulaire({ statut: "consultant", trigramme: "xyz" }), new Set()).apres.trigramme).toBe("XYZ");
  });

  it("statut inconnu refusé ; client et fin de mission gardés seulement pour un statut « en mission »", () => {
    expect(calculerChangementsFiche(avant, formulaire({ statut: "n_importe_quoi" }), new Set()).apres.statut).toBe("consultant");
    const enMission = calculerChangementsFiche(avant, formulaire({ statut: "en_mission_unitech", mission_client: "EDF", mission_fin: "2027-03-31" }), new Set()).apres;
    expect([enMission.mission_client, enMission.mission_fin]).toEqual(["EDF", "2027-03-31"]);
    const candidat = calculerChangementsFiche(avant, formulaire({ statut: "candidat", mission_client: "EDF" }), new Set()).apres;
    expect(candidat.mission_client).toBeNull();
  });
});
