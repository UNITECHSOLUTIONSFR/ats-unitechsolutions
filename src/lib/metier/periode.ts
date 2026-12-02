/** Périodes d'expérience d'un CV (affichage) : « 2019 – 2023 », « depuis 2021 », durée en mois. */

/** Durée en mois entre deux dates AAAA-MM-JJ (fin absente = aujourd'hui) ; null sans début. */
export function dureeMois(debut: string | null, fin: string | null, aujourdhui = new Date()): number | null {
  if (!debut) return null;
  const d = new Date(debut), f = fin ? new Date(fin) : aujourdhui;
  const mois = (f.getUTCFullYear() - d.getUTCFullYear()) * 12 + (f.getUTCMonth() - d.getUTCMonth()) + 1;
  return mois > 0 && mois < 600 ? mois : null;
}

export function periode(debut: string | null, fin: string | null): string {
  const a = (d: string | null) => d?.slice(0, 4) ?? null;
  if (!a(debut)) return fin ? `jusqu'en ${a(fin)}` : "";
  return fin ? (a(debut) === a(fin) ? `${a(debut)}` : `${a(debut)} – ${a(fin)}`) : `depuis ${a(debut)}`;
}
