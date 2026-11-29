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
