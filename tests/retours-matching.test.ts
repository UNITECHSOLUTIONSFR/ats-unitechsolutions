import { describe, expect, it } from "vitest";
import { compteurQualite, estMotif, estNiveau, MOTIFS, ordonnerSelonRetours } from "@/lib/missions/retours";

const p = (id: string) => ({ consultant_id: id });

describe("retours de l'équipe sur les profils (03/12/2026)", () => {
  it("4 niveaux et 6 motifs, jamais le TJM", () => {
    expect(["tres_bon", "partiel", "moyen", "pas"].every(estNiveau)).toBe(true);
    expect(estNiveau("bon")).toBe(false);
    expect(MOTIFS.map((m) => m.cle)).toEqual(["metier", "junior", "senior", "competence", "localisation", "disponibilite"]);
    expect(estMotif("tjm")).toBe(false);
  });

  it("un profil « Pas pour cette mission » passe en bas, les autres gardent leur ordre", () => {
    const r = new Map([["b", { avis: "pas" }], ["c", { avis: "moyen" }]]);
    const { gardes, ecartes } = ordonnerSelonRetours([p("a"), p("b"), p("c"), p("d")], r);
    expect(gardes.map((x) => x.consultant_id)).toEqual(["a", "c", "d"]);
    expect(ecartes.map((x) => x.consultant_id)).toEqual(["b"]);
  });

  it("compteur de qualité sur les 10 premiers profils", () => {
    const profils = Array.from({ length: 12 }, (_, i) => p(`c${i}`));
    const r = new Map([["c0", { avis: "tres_bon" }], ["c1", { avis: "partiel" }], ["c2", { avis: "pas" }], ["c11", { avis: "tres_bon" }]]);
    expect(compteurQualite(profils, r)).toEqual({ tres_bon: 1, partiel: 1, moyen: 0, pas: 1, sansAvis: 7, total: 10 });
  });
});
