import { describe, expect, it } from "vitest";
import { calculerChangementsFiche, type FicheAvant } from "@/lib/consultants/enregistrement";
import { majFicheDepuisCellule } from "@/lib/tableau/modele";

/**
 * Une fiche s'écrit de deux façons : le formulaire de la fiche et une case du tableau (Consultants). Les deux doivent donner
 * le même résultat pour la même saisie (chantier « outil propre », 04/12/2026). Seule différence voulue : dans le tableau,
 * vider une case est un geste explicite, donc la valeur est effacée ; sur la fiche, une case vide garde la valeur.
 */
const avant: FicheAvant = { prenom: "Amine", nom: "AIT OUMAJOUD", trigramme: "AAI", statut: "consultant", telephone_e164: "+33612345678", telephone_brut: null, email: "a@b.fr" };
const fiche = (champ: string, valeur: string) => calculerChangementsFiche(avant, (k) => (k === "statut" ? "consultant" : k === champ ? valeur : null), new Set()).apres;

describe("fiche et tableau : mêmes règles d'écriture", () => {
  it("téléphone normalisé de la même façon", () => {
    expect(majFicheDepuisCellule("telephone", "06 98 76 54 32")?.telephone_e164).toBe(fiche("telephone", "06 98 76 54 32").telephone_e164);
  });
  it("email en minuscules de la même façon", () => {
    expect(majFicheDepuisCellule("email", "Jean.Dupont@Exemple.FR")?.email).toBe(fiche("email", "Jean.Dupont@Exemple.FR").email);
  });
  it("le nom ne peut jamais être vidé", () => {
    expect(majFicheDepuisCellule("nom", "")).toBeNull();
    expect(calculerChangementsFiche(avant, (k) => (k === "statut" ? "consultant" : null), new Set(["nom"])).apres.nom).toBe("AIT OUMAJOUD");
  });
  it("seule différence voulue : une case vidée dans le tableau efface, une case vide sur la fiche garde", () => {
    expect(majFicheDepuisCellule("notes", "")).toEqual({ notes: null });
    expect(calculerChangementsFiche({ ...avant, notes: "Bon contact" }, (k) => (k === "statut" ? "consultant" : null), new Set()).apres.notes).toBe("Bon contact");
  });
});
