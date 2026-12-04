import { describe, expect, it } from "vitest";
import { champsApresDeplacement, lireColonne } from "@/lib/trello/regles";
import { etiquetteLimite, joursAvantLimite, SEUIL_URGENCE_JOURS } from "@/lib/missions/urgence";

describe("missions : règles de l'équipe", () => {
  it("seules Missions en cours, Sourcing Anaëlle et Sourcing Amadou sont travaillées par l'IA (02/12/2026)", () => {
    expect(["Missions en cours", "Sourcing Anaëlle", "Sourcing Amadou"].map((c) => lireColonne(c)?.travaillee)).toEqual([true, true, true]);
    expect(["Sourcing M.CISSE", "Sourcing Kefi", "Positionnement client", "GO", "Hold"].map((c) => lireColonne(c)?.travaillee)).toEqual([false, false, false, false, false]);
  });
  it("Sourcing M. Cissé : visible et ouverte (recruteur affiché), mais 0 $ d'IA", () => {
    expect(lireColonne("Sourcing M.CISSE")).toMatchObject({ statut: "ouverte", recruteur: "M. Cissé", travaillee: false });
  });
  it("glisser une carte dans le Kanban donne le statut de sa nouvelle colonne", () => {
    expect(champsApresDeplacement("Missions en cours")).toMatchObject({ statut: "ouverte" });
    expect(champsApresDeplacement("GO")).toMatchObject({ statut: "pourvue" });
  });
  it("mission urgente : date limite dans 2 jours ou moins", () => {
    expect(SEUIL_URGENCE_JOURS).toBe(2);
    const auj = Date.parse("2026-12-04T10:00:00Z");
    expect(joursAvantLimite("2026-12-06", auj)).toBe(2);
    expect(etiquetteLimite("2026-12-06", auj)?.texte).toMatch(/Urgent/);
    expect(etiquetteLimite("2026-12-20", auj)?.texte).not.toMatch(/Urgent/);
  });
});
