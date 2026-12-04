import { describe, expect, it } from "vitest";
import { controleDeNuit, doitEnchainer } from "@/lib/sync/rythme";

describe("rythme des tâches automatiques", () => {
  it("contrôle complet de la liste des consultants : seulement au passage de 3 h (Paris), hiver comme été", () => {
    expect(controleDeNuit(new Date("2026-12-04T02:00:30Z"))).toBe(true);
    expect(controleDeNuit(new Date("2026-07-04T01:05:00Z"))).toBe(true);
    expect(controleDeNuit(new Date("2026-12-04T02:15:00Z"))).toBe(false);
    expect(controleDeNuit(new Date("2026-12-04T08:00:00Z"))).toBe(false);
  });
  it("lecture en une fois : on enchaîne tant que ça avance, on s'arrête au moindre blocage", () => {
    expect(doitEnchainer({ recalcules: 2, restants: 3, erreurs: [] })).toBe(true);
    expect(doitEnchainer({ recalcules: 2, restants: 0, erreurs: [] })).toBe(false);
    expect(doitEnchainer({ recalcules: 0, restants: 3, erreurs: [] })).toBe(false);
    expect(doitEnchainer({ recalcules: 1, restants: 3, erreurs: ["plafond"] })).toBe(false);
  });
});
