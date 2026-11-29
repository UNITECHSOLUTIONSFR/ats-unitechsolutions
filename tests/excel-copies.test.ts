import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { memeLigne } from "@/lib/import/ecriture";

describe("synchronisation Excel : une seule copie par ligne", () => {
  it("même contenu dans un autre ordre de colonnes = même ligne", () => {
    expect(memeLigne({ Nom: "DUPONT", Prénom: "Jean" }, { Prénom: "Jean", Nom: "DUPONT" })).toBe(true);
  });
  it("une case vide ne compte pas comme une différence", () => {
    expect(memeLigne({ Nom: "DUPONT", Notes: "" }, { Nom: "DUPONT" })).toBe(true);
  });
  it("une valeur changée = ligne changée", () => {
    expect(memeLigne({ Nom: "DUPONT" }, { Nom: "DURAND" })).toBe(false);
  });
});
