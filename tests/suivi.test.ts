import { describe, expect, it } from "vitest";
import { dateValable, etatRappel, jourParis } from "@/lib/rappels/regles";
import { nomVivier } from "@/lib/viviers/regles";
import { dateEtape, horizonDispo, joursDepuis, libelleJours, limiteMois, LIGNES_PAR_PAGE, manquesDossier, pageDepuis } from "@/lib/suivi/regles";
import { TYPES_NOTE } from "@/lib/consultants/types-note";

/** Suivi au quotidien (29/12/2026) : règles des rappels, viviers, listes du Suivi et journal des contacts. */
describe("rappels", () => {
  it("en retard, du jour ou à venir selon le jour de Paris", () => {
    expect(etatRappel("2026-12-28", "2026-12-29")).toBe("en_retard");
    expect(etatRappel("2026-12-29", "2026-12-29")).toBe("aujourdhui");
    expect(etatRappel("2026-12-30", "2026-12-29")).toBe("a_venir");
  });
  it("jour de Paris : 23 h 30 UTC le 31/12 = déjà le 1er janvier à Paris", () => {
    expect(jourParis(0, Date.parse("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(jourParis(1, Date.parse("2026-12-29T10:00:00Z"))).toBe("2026-12-30");
  });
  it("seules les vraies dates du calendrier sont acceptées", () => {
    expect(dateValable("2026-12-29")).toBe(true);
    expect(dateValable("2026-02-30")).toBe(false);
    expect(dateValable("29/12/2026")).toBe(false);
    expect(dateValable("")).toBe(false);
  });
});

describe("viviers", () => {
  it("nom nettoyé ; vide ou trop long refusé (comme la base)", () => {
    expect(nomVivier("  Java   dispo  Paris ")).toBe("Java dispo Paris");
    expect(nomVivier("   ")).toBeNull();
    expect(nomVivier("x".repeat(81))).toBeNull();
    expect(nomVivier("x".repeat(80))).toBe("x".repeat(80));
  });
});

describe("listes du Suivi", () => {
  it("jours écoulés : 0 le jour même, jamais négatif", () => {
    const maintenant = Date.parse("2026-12-29T12:00:00Z");
    expect(joursDepuis("2026-12-29T08:00:00Z", maintenant)).toBe(0);
    expect(joursDepuis("2026-12-19T12:00:00Z", maintenant)).toBe(10);
    expect(joursDepuis("2027-01-05T12:00:00Z", maintenant)).toBe(0);
    expect(libelleJours(0)).toBe("aujourd'hui");
    expect(libelleJours(1)).toBe("depuis 1 jour");
    expect(libelleJours(12)).toBe("depuis 12 jours");
  });
  it("dossier complet = CV + coordonnées + disponibilité + TJM : ce qui manque est listé", () => {
    expect(manquesDossier({ sans_cv: true, sans_coordonnees: false, sans_dispo: true, sans_tjm: false })).toEqual(["CV", "disponibilité"]);
    expect(manquesDossier({ sans_cv: false, sans_coordonnees: false, sans_dispo: false, sans_tjm: false })).toEqual([]);
  });
  it("pages : la page 1 par défaut, une valeur fausse revient à la page 1", () => {
    expect(pageDepuis(undefined)).toEqual({ page: 1, debut: 0 });
    expect(pageDepuis("3")).toEqual({ page: 3, debut: 2 * LIGNES_PAR_PAGE });
    expect(pageDepuis("abc")).toEqual({ page: 1, debut: 0 });
    expect(pageDepuis("-2")).toEqual({ page: 1, debut: 0 });
  });
  it("« pas contacté depuis N mois » : rien par défaut, N mois en arrière sinon", () => {
    expect(limiteMois(undefined)).toEqual({ mois: null, avant: null });
    expect(limiteMois("0")).toEqual({ mois: null, avant: null });
    const r = limiteMois("3", new Date("2026-12-29T12:00:00Z"));
    expect(r.mois).toBe(3);
    expect(r.avant?.slice(0, 10)).toBe("2026-09-29");
  });
  it("horizons des disponibilités : 15 ou 30 jours (les filtres rapides existants), 30 par défaut", () => {
    expect(horizonDispo("15")).toBe(15);
    expect(horizonDispo("30")).toBe(30);
    expect(horizonDispo("99")).toBe(30);
    expect(horizonDispo(undefined)).toBe(30);
  });
  it("étape du suivi datée par le dernier changement noté, sinon la dernière mise à jour", () => {
    expect(dateEtape({ updated_at: "2026-12-20T10:00:00Z", propositions_historique: [{ created_at: "2026-12-01T10:00:00Z" }, { created_at: "2026-12-10T10:00:00Z" }] })).toBe("2026-12-10T10:00:00Z");
    expect(dateEtape({ updated_at: "2026-12-20T10:00:00Z", propositions_historique: [] })).toBe("2026-12-20T10:00:00Z");
    expect(dateEtape({ updated_at: "2026-12-20T10:00:00Z" })).toBe("2026-12-20T10:00:00Z");
  });
});

describe("journal des contacts", () => {
  it("les types d'une note sont ceux autorisés par la base ; « note » reste la valeur des notes déjà écrites", () => {
    expect([...TYPES_NOTE].sort()).toEqual(["appel", "email", "note", "rendez_vous"]);
  });
});
