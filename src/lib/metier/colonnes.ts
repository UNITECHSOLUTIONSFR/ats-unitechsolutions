import { sansAccents } from "./texte";

/**
 * Colonnes Trello TRAVAILLÉES (règle de l'utilisatrice du 02/12/2026) : seules « Missions en cours », « Sourcing Anaëlle »
 * et « Sourcing Amadou » sont lues par l'IA et reçoivent des profils. Toutes les autres cartes (y compris « Sourcing M. Cissé »)
 * restent visibles dans l'outil, sans aucun travail de l'IA : 0 $.
 */
const TRAVAILLEES = new Set(["missions en cours", "mission en cours", "sourcing anaelle", "sourcing amadou"]);

export function colonneTravaillee(nom: string | null | undefined): boolean {
  return !!nom && TRAVAILLEES.has(sansAccents(nom).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
}
