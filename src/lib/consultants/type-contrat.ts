/** Type de contrat du consultant (règle de l'utilisatrice du 29/11/2026 : demandé à l'ouverture de la fiche s'il manque). */
export const TYPES_CONTRAT = [["freelance", "Freelance / Régie"], ["cdi", "CDI ESN / Portage"], ["les_deux", "Les deux"]] as const;
export type TypeContrat = (typeof TYPES_CONTRAT)[number][0];
export const libelleContrat = (t: string | null | undefined) => TYPES_CONTRAT.find(([k]) => k === t)?.[1] ?? null;
