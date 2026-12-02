import { describe, expect, it, vi } from "vitest";
import type { LigneClassement } from "@/lib/matching/classement";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ clientSupabaseAdmin: () => ({}) }));

const { rangement, detailDepuis, empreinte } = await import("@/lib/matching/notes");
const { motifSynonyme } = await import("@/lib/matching/mission");
const { missionsALire } = await import("@/lib/matching/stockage");
const { VERSION_MOTEUR_V5, CV_LUS_PAR_MISSION } = await import("@/lib/matching/v5");
const { colonneTravaillee } = await import("@/lib/metier/colonnes");

const ligne = (id: string, note: number | null, similarite = 0.5): LigneClassement => ({
  consultant_id: id, prenom: "A", nom: id, trigramme: "AAA", telephone_e164: null, email: null, intitule_poste: null,
  disponibilite: null, disponible_le: null, pdf_anonyme_url: null, word_url: null, annees_experience: null,
  resultat: { score: note ?? 0, elimine: false, motifsElimination: [], raisons: [], alertes: [] },
  avisIA: note == null ? null : { verdict: "pertinent", raison: "", note, detail: null },
  similarite, eligible: true,
} as unknown as LigneClassement);

describe("matching v5 (seule version depuis le 02/12/2026)", () => {
  it("l'IA lit les 200 CV les plus proches par mission (décision du 02/12/2026, ≈ 0,10 $)", () => {
    expect(CV_LUS_PAR_MISSION).toBe(200);
  });

  it("rangement : note la plus haute d'abord, puis le plus proche par le sens ; affichés = notes ≥ 31", () => {
    const r = rangement([ligne("b", 40, 0.9), ligne("a", 80, 0.1), ligne("c", 40, 0.95), ligne("d", 20, 0.99)]);
    expect(r.top.map((l) => l.consultant_id)).toEqual(["a", "c", "b", "d"]);
    expect(r.pertinents).toBe(3);
    expect(r.total).toBe(4);
    expect(r.ordre[0]).toEqual(["a", 80, 1]);
    expect(r.scores.d).toEqual([20, false]);
  });

  it("une note est gardée tant que ni la mission ni le CV ne changent (empreinte stable)", () => {
    const mission = empreinte("texte mission");
    expect(empreinte(mission, "hashCV1")).toBe(empreinte(mission, "hashCV1"));
    expect(empreinte(mission, "hashCV1")).not.toBe(empreinte(mission, "hashCV2"));
    expect(empreinte(empreinte("autre mission"), "hashCV1")).not.toBe(empreinte(mission, "hashCV1"));
  });

  it("détail de la note : critère par critère (atteint / partiel / non)", () => {
    const d = detailDepuis({ ref: "C1", note: 70, raison: "Bon profil", criteres: [
      { critere: "Java", niveau: "atteint", preuve: "5 ans chez X" }, { critere: "Kafka", niveau: "partiel", preuve: "projet" }, { critere: "SAP", niveau: "non", preuve: "" },
    ] } as never);
    expect(d.analyse?.map((a) => [a.exigence, a.atteint, a.niveau])).toEqual([["Java", true, "atteint"], ["Kafka", false, "partiel"], ["SAP", false, "non"]]);
  });

  it("missions à lire : colonnes travaillées seulement (Missions en cours, Sourcing Anaëlle, Sourcing Amadou), jamais relues", () => {
    const missions = [
      { id: "neuve", trello_colonne: "Missions en cours", trello_carte_id: "c1", trello_empreinte: "e1" },
      { id: "lue", trello_colonne: "Missions en cours", trello_carte_id: "c2", trello_empreinte: "e2" },
      { id: "incomplete", trello_colonne: "Sourcing Amadou", trello_carte_id: "c3", trello_empreinte: "e3" },
      { id: "anaelle", trello_colonne: "Sourcing Anaëlle", trello_carte_id: "c4", trello_empreinte: "e4" },
      { id: "cisse", trello_colonne: "Sourcing M.CISSE", trello_carte_id: "c5", trello_empreinte: "e5" },
      { id: "kanban", trello_colonne: "Positionnement client", trello_carte_id: "c6", trello_empreinte: "e6" },
      { id: "pas-encore-analysee", trello_colonne: "Missions en cours", trello_carte_id: "c7", trello_empreinte: null },
    ];
    const par = new Map<string, { calcule_le?: unknown; version?: unknown; a_recalculer?: unknown }>([
      ["lue", { calcule_le: "2026-11-30", version: VERSION_MOTEUR_V5, a_recalculer: false }],
      ["incomplete", { calcule_le: "2026-11-30", version: VERSION_MOTEUR_V5, a_recalculer: true }],
    ]);
    expect(missionsALire(missions, par).map((m) => m.id)).toEqual(["neuve", "incomplete", "anaelle"]);
  });

  it("colonnes travaillées : 0 $ pour toute autre carte, Sourcing M. Cissé compris", () => {
    expect(["Missions en cours", "Sourcing Anaëlle", "Sourcing Anaelle", "Sourcing Amadou"].map(colonneTravaillee)).toEqual([true, true, true, true]);
    expect(["Sourcing M.CISSE", "Sourcing M Cissé", "Sourcing Kefi", "Positionnement", "GO CLIENT", null].map(colonneTravaillee)).toEqual([false, false, false, false, false, false]);
  });

  it("critères : synonymes trouvés sans tenir compte des accents ni des séparateurs", () => {
    // Expression Postgres (\\m = début de mot) : vérifiée ici avec son équivalent JavaScript.
    const js = (s: string) => new RegExp(motifSynonyme(s)!.replace(/\\m/g, "\\b").replace(/\\M/g, "\\b"), "i");
    expect(js("Full stack").test("développeur fullstack")).toBe(true);
    expect(js("Full stack").test("full-stack senior")).toBe(true);
    expect(js("securite").test("expert sécurité réseau")).toBe(true);
    expect(motifSynonyme("é")).toBeNull();
  });
});
