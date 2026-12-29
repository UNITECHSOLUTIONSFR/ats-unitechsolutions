/** Règles des rappels (29/12/2026) : un rappel est en retard, du jour ou à venir, selon le jour de Paris. */
export type EtatRappel = "en_retard" | "aujourdhui" | "a_venir";

/** Jour de Paris (AAAA-MM-JJ), décalé de n jours. */
export function jourParis(n = 0, maintenant = Date.now()): string {
  return new Date(maintenant + n * 86_400_000).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
}

export function etatRappel(le: string, aujourdhui = jourParis()): EtatRappel {
  const jour = le.slice(0, 10);
  return jour < aujourdhui ? "en_retard" : jour === aujourdhui ? "aujourdhui" : "a_venir";
}

/** Date saisie valable (AAAA-MM-JJ, jour réel du calendrier). */
export function dateValable(le: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(le)) return false;
  const d = new Date(`${le}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === le;
}
