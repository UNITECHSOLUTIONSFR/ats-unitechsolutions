/** Règles des écrans « Suivi » (29/12/2026) : calculs simples, sans IA, testés. */

/** Lignes par page des listes du Suivi (même taille que l'écran Consultants, 50 lignes). */
export const LIGNES_PAR_PAGE = 50;

/** Disponibilité « à vérifier » : non mise à jour depuis plus de 3 mois (règle existante du filtre rapide de l'écran Consultants). */
export const DISPO_ANCIENNE_JOURS = 90;

/** Horizons proposés pour « se libèrent bientôt » : les mêmes que les filtres rapides de l'écran Consultants (15 et 30 jours). */
export const HORIZONS_DISPO = [15, 30] as const;
export const horizonDispo = (brut: string | undefined): (typeof HORIZONS_DISPO)[number] => (brut === "15" ? 15 : 30);

/** Nombre de jours entiers écoulés depuis une date (0 le jour même). */
export function joursDepuis(iso: string, maintenant = Date.now()): number {
  return Math.max(0, Math.floor((maintenant - Date.parse(iso)) / 86_400_000));
}

export const libelleJours = (n: number) => (n === 0 ? "aujourd'hui" : n === 1 ? "depuis 1 jour" : `depuis ${n} jours`);

/** Ce qui manque à un dossier pour être complet (règle du 29/11/2026 : CV, coordonnées, disponibilité, TJM). */
export function manquesDossier(d: { sans_cv: boolean; sans_coordonnees: boolean; sans_dispo: boolean; sans_tjm: boolean }): string[] {
  return [d.sans_cv && "CV", d.sans_coordonnees && "coordonnées", d.sans_dispo && "disponibilité", d.sans_tjm && "TJM"].filter(Boolean) as string[];
}

export const MOTIFS_DOUBLON: Record<string, string> = { nom: "Même prénom et nom", email: "Même email", telephone: "Même téléphone" };

/** Numéro de page lu dans l'adresse (1 par défaut) et position de départ correspondante. */
export function pageDepuis(brut: string | undefined): { page: number; debut: number } {
  const page = Math.max(1, Math.floor(Number(brut) || 1));
  return { page, debut: (page - 1) * LIGNES_PAR_PAGE };
}

/** Date limite « pas contacté depuis N mois » (N saisi à l'écran, rien par défaut : tous les contacts, du plus ancien au plus récent). */
export function limiteMois(brut: string | undefined, maintenant = new Date()): { mois: number | null; avant: string | null } {
  const mois = Math.floor(Number(brut));
  if (!brut || !Number.isFinite(mois) || mois < 1) return { mois: null, avant: null };
  const d = new Date(maintenant);
  d.setMonth(d.getMonth() - mois);
  return { mois, avant: d.toISOString() };
}

/** Date d'arrivée d'un profil à son étape de suivi : dernier changement d'étape noté, sinon dernière mise à jour du suivi. */
export function dateEtape(p: { updated_at: string; propositions_historique?: { created_at: string }[] | null }): string {
  return (p.propositions_historique ?? []).map((h) => h.created_at).sort().at(-1) ?? p.updated_at;
}
