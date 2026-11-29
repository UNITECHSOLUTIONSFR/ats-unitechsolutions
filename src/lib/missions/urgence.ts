/** Mission urgente : date limite dans 2 jours ou moins (décision de l'utilisatrice du 29/11/2026). */
export const SEUIL_URGENCE_JOURS = 2;

/** Jours restants avant la date limite (heure de Paris) ; null sans date limite. */
export function joursAvantLimite(dateLimite: string | null | undefined, maintenant = Date.now()): number | null {
  if (!dateLimite) return null;
  const aujourdhui = new Date(maintenant).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  return Math.round((Date.parse(`${dateLimite}T12:00:00Z`) - Date.parse(`${aujourdhui}T12:00:00Z`)) / 86_400_000);
}

/** Texte et couleur de la date limite : dépassée (gris), urgente (rouge, 2 jours ou moins), sinon la date (orange). */
export function etiquetteLimite(dateLimite: string | null | undefined, maintenant = Date.now()): { texte: string; classes: string } | null {
  const j = joursAvantLimite(dateLimite, maintenant);
  if (j === null) return null;
  const date = new Date(`${dateLimite}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  if (j < 0) return { texte: `Date limite dépassée (${date})`, classes: "bg-slate-100 text-slate-500" };
  if (j === 0) return { texte: "Urgent · date limite aujourd'hui", classes: "bg-red-50 text-red-700 ring-1 ring-red-200" };
  if (j === 1) return { texte: "Urgent · date limite demain", classes: "bg-red-50 text-red-700 ring-1 ring-red-200" };
  if (j <= SEUIL_URGENCE_JOURS) return { texte: `Urgent · date limite le ${date} (J-${j})`, classes: "bg-red-50 text-red-700 ring-1 ring-red-200" };
  return { texte: `Date limite le ${date} (J-${j})`, classes: "bg-[#fef3c7] text-[#b45309]" };
}
