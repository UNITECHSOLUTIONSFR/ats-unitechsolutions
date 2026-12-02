/**
 * Heure de Paris (0 à 23), heure d'été comprise. Attention : en français, le format « heure seule » donne « 03 h »
 * (Number(« 03 h ») = NaN) ; d'où cette fonction unique, testée (défaut trouvé le 02/12/2026 : le contrôle complet de 3 h
 * de la liste des consultants ne se lançait jamais).
 */
export function heureParis(date: Date = new Date()): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).formatToParts(date).find((p) => p.type === "hour")?.value;
  return Number(h);
}
