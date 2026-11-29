import { describe, expect, it } from "vitest";
import { filtreRapide } from "@/lib/tableau/modele";
import { criteresValides } from "@/lib/tableau/page";

describe("filtres de la liste Consultants (refonte du 29/11/2026)", () => {
  const maintenant = Date.parse("2026-11-29T12:00:00Z");
  const l = (meta: Record<string, string>) => ({ id: "x", position: 1, consultant_id: "c", valeurs: {}, meta });
  it("disponibles sous 15 et 30 jours", () => {
    expect(filtreRapide(l({ dispoLe: "2026-12-10" }), "dispo15", maintenant)).toBe(true);
    expect(filtreRapide(l({ dispoLe: "2026-12-20" }), "dispo15", maintenant)).toBe(false);
    expect(filtreRapide(l({ dispoLe: "2026-12-20" }), "dispo30", maintenant)).toBe(true);
    expect(filtreRapide(l({ dispo: "Immédiate" }), "dispo15", maintenant)).toBe(true);
  });
  it("les filtres de statut et les nouveaux filtres passent jusqu'à la base", () => {
    const c = criteresValides({ rapides: ["unitech", "ailleurs", "ne_pas_contacter", "dispo15", "dispo30", "tjm650", "inconnu"] });
    expect(c.rapides).toEqual(["unitech", "ailleurs", "ne_pas_contacter", "dispo15", "dispo30", "tjm650"]);
  });
});

describe("règle du TJM (29/11/2026)", async () => {
  const { lireTJM } = await import("@/app/(app)/recherche/recherche");
  it("fourchette = moyenne ; « k » = salaire annuel", () => {
    expect(lireTJM("500-600")).toEqual({ tjm: 550, salaire: null });
    expect(lireTJM("500 / 600").tjm).toBe(550);
    expect(lireTJM("TJM 550").tjm).toBe(550);
    expect(lireTJM("45k")).toEqual({ tjm: null, salaire: 45000 });
    expect(lireTJM("52-55k").tjm).toBeNull();
    expect(lireTJM("35K - 40K / 350 - 400").tjm).toBe(375);
    expect(lireTJM("CDI")).toEqual({ tjm: null, salaire: null });
  });
});
