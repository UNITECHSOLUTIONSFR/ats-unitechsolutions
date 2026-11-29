import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { periodeValide, tranches } from "@/lib/statistiques/calcul";

describe("Statistiques : périodes (29/11/2026)", () => {
  const maintenant = Date.parse("2026-11-29T12:00:00Z");
  it("12 dernières semaines : 12 tranches d'une semaine", () => {
    const t = tranches("12s", maintenant);
    expect(t).toHaveLength(12);
    expect(t[11].fin - t[11].debut).toBe(7 * 86_400_000);
  });
  it("trimestre : semaines depuis début octobre ; année : un mois par tranche jusqu'à novembre", () => {
    expect(tranches("trimestre", maintenant)[0].debut).toBeLessThanOrEqual(Date.parse("2026-10-01T00:00:00Z"));
    expect(tranches("annee", maintenant)).toHaveLength(11);
  });
  it("période inconnue = 12 semaines", () => expect(periodeValide("n'importe")).toBe("12s"));
});
