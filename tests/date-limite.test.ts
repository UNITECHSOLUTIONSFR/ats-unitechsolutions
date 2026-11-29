import { describe, expect, it } from "vitest";
import { lireDateLimite } from "@/lib/missions/date-limite";

describe("date limite des missions (29/11/2026)", () => {
  const recue = new Date("2026-11-25T10:00:00Z");
  it("formats rencontrés dans Trello", () => {
    expect(lireDateLimite("**Date limite de réponse :** 02/12/2026", recue)).toBe("2026-12-02");
    expect(lireDateLimite("Deadline réponse :** 04/12/2026 à 18h", recue)).toBe("2026-12-04");
    expect(lireDateLimite("Deadline réponse : 17/11\r", recue)).toBe("2026-11-17");
    expect(lireDateLimite("Deadline :** 05/01", recue)).toBe("2027-01-05");
  });
  it("rien d'exploitable = null", () => {
    expect(lireDateLimite("Démarrage ASAP", recue)).toBeNull();
    expect(lireDateLimite("Date limite : 45/13/2026", recue)).toBeNull();
  });
});

describe("urgence (2 jours ou moins, 29/11/2026)", async () => {
  const { etiquetteLimite } = await import("@/lib/missions/urgence");
  const maintenant = Date.parse("2026-11-30T10:00:00Z");
  it("rouge à J-2, orange au-delà, gris si dépassée", () => {
    expect(etiquetteLimite("2026-12-02", maintenant)?.texte).toContain("Urgent");
    expect(etiquetteLimite("2026-12-03", maintenant)?.texte).not.toContain("Urgent");
    expect(etiquetteLimite("2026-11-28", maintenant)?.texte).toContain("dépassée");
  });
});
