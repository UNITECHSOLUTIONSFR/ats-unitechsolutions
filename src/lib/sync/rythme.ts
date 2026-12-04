import { heureParis } from "@/lib/metier/heure";

/**
 * Règles de rythme des tâches automatiques (fonctions pures, testées dans tests/taches-rythme.test.ts).
 */

/** Contrôle complet de la liste des consultants : une fois par nuit, au passage de 3 h (heure de Paris). */
export function controleDeNuit(date: Date = new Date()): boolean {
  return heureParis(date) === 3 && date.getUTCMinutes() < 10;
}

/**
 * Lecture d'une mission « en une fois » (règle du 02/12/2026) : un nouveau passage du matching est lancé aussitôt tant qu'il
 * reste des missions à lire, que le passage a avancé et que rien n'a bloqué (plafond IA, panne) ; sinon on s'arrête.
 */
export function doitEnchainer(c: { recalcules: number; restants: number; erreurs: string[] }): boolean {
  return c.restants > 0 && c.recalcules > 0 && c.erreurs.length === 0;
}
