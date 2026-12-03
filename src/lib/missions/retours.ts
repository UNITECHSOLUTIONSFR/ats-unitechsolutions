/**
 * Retours de l'équipe sur un profil pour une mission (décision de l'utilisatrice du 03/12/2026) : 4 niveaux, un motif en un
 * clic quand ce n'est pas « Très bon », profils écartés passés en bas de la liste, compteur de qualité des 10 premiers.
 * Le TJM n'est jamais un motif : il ne sert jamais au classement.
 */
export const NIVEAUX = [
  { cle: "tres_bon", libelle: "✅ Très bon", titre: "Très bon : à appeler" },
  { cle: "partiel", libelle: "🟢 Partiel", titre: "Bon profil, mais il manque un point" },
  { cle: "moyen", libelle: "🟠 Moyen", titre: "À garder en réserve" },
  { cle: "pas", libelle: "❌ Pas pour cette mission", titre: "Pas pour cette mission" },
] as const;
export type Niveau = (typeof NIVEAUX)[number]["cle"];

export const MOTIFS = [
  { cle: "metier", libelle: "Métier différent" },
  { cle: "junior", libelle: "Trop junior" },
  { cle: "senior", libelle: "Trop senior" },
  { cle: "competence", libelle: "Compétence clé absente" },
  { cle: "localisation", libelle: "Localisation" },
  { cle: "disponibilite", libelle: "Disponibilité" },
] as const;
export type Motif = (typeof MOTIFS)[number]["cle"];

export const estNiveau = (v: unknown): v is Niveau => NIVEAUX.some((n) => n.cle === v);
export const estMotif = (v: unknown): v is Motif => MOTIFS.some((m) => m.cle === v);
export const libelleMotif = (m: string | null | undefined) => MOTIFS.find((x) => x.cle === m)?.libelle ?? null;

/** Profils écartés par l'équipe (« Pas pour cette mission ») passés en bas, dans leur ordre ; les autres gardent le leur. */
export function ordonnerSelonRetours<T extends { consultant_id: string }>(profils: T[], retours: Map<string, { avis: string }>): { gardes: T[]; ecartes: T[] } {
  const ecarte = (p: T) => retours.get(p.consultant_id)?.avis === "pas";
  return { gardes: profils.filter((p) => !ecarte(p)), ecartes: profils.filter(ecarte) };
}

/** Compteur de qualité : retours donnés sur les 10 premiers profils proposés par l'outil (rang d'origine). */
export function compteurQualite(profils: { consultant_id: string }[], retours: Map<string, { avis: string }>, nombre = 10) {
  const premiers = profils.slice(0, nombre);
  const compte = { tres_bon: 0, partiel: 0, moyen: 0, pas: 0, sansAvis: 0, total: premiers.length };
  for (const p of premiers) {
    const a = retours.get(p.consultant_id)?.avis;
    if (a && estNiveau(a)) compte[a]++; else compte.sansAvis++;
  }
  return compte;
}
