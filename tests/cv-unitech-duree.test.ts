import { describe, expect, it } from "vitest";
import { dureeDepuisPeriode } from "@/lib/cv-unitech/generation";

const auj = new Date("2026-11-12");
describe("durée d'une mission", () => {
  it("lit les formats courants", () => {
    expect(dureeDepuisPeriode("Janvier 2024 – Juin 2026", auj)).toBe("2 ans 6 mois");
    expect(dureeDepuisPeriode("03/2021 - Aujourd'hui", auj)).toBe("5 ans 9 mois");
    expect(dureeDepuisPeriode("2019 – 2021", auj)).toBe("3 ans");
    expect(dureeDepuisPeriode("Septembre 2025 à février 2026", auj)).toBe("6 mois");
  });
  it("null si la période ne se lit pas", () => {
    expect(dureeDepuisPeriode("Depuis longtemps", auj)).toBeNull();
  });
});
