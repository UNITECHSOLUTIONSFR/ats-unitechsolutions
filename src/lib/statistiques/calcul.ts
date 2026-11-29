import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lireTout } from "@/lib/supabase/pages";

export type Periode = "12s" | "trimestre" | "annee";
export const PERIODES: [Periode, string][] = [["12s", "12 dernières semaines"], ["trimestre", "Ce trimestre"], ["annee", "Cette année"]];
export const periodeValide = (p: unknown): Periode => (p === "trimestre" || p === "annee" ? p : "12s");

const JOUR = 86_400_000;

/** Lundi 0 h (UTC) de la semaine contenant cet instant. */
export function lundi(t: number): number {
  const d = new Date(t);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.getTime();
}

/** Tranches du graphique : par semaine (12 semaines, trimestre), par mois (année). */
export function tranches(periode: Periode, maintenant: number): { debut: number; fin: number; libelle: string }[] {
  const d = new Date(maintenant);
  if (periode === "annee") {
    const annee = d.getUTCFullYear();
    return Array.from({ length: d.getUTCMonth() + 1 }, (_, m) => {
      const debut = Date.UTC(annee, m, 1), fin = Date.UTC(annee, m + 1, 1);
      return { debut, fin, libelle: new Date(debut).toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" }) };
    });
  }
  const depart = periode === "trimestre" ? lundi(Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1)) : lundi(maintenant - 11 * 7 * JOUR);
  const n = Math.floor((lundi(maintenant) - depart) / (7 * JOUR)) + 1;
  return Array.from({ length: n }, (_, i) => {
    const debut = depart + i * 7 * JOUR;
    return { debut, fin: debut + 7 * JOUR, libelle: new Date(debut).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }) };
  });
}

/** Chiffres de l'écran Statistiques pour une période (mêmes calculs pour l'écran et l'export Excel). */
export async function calculerStatistiques(supabase: SupabaseClient, periode: Periode, maintenant = Date.now()) {
  const t = tranches(periode, maintenant);
  const debut = t[0].debut;
  const [nouveaux, { data: props }, { data: missions }, { data: historique }] = await Promise.all([
    lireTout<{ created_at: string; source: string }>((a, b) => supabase.from("consultants").select("created_at, source").neq("source", "import_excel").gte("created_at", new Date(debut).toISOString()).range(a, b)),
    supabase.from("propositions").select("statut").limit(10000),
    supabase.from("missions").select("id, statut, created_at"),
    supabase.from("propositions_historique").select("nouveau_statut, created_at, propositions(mission_id)").eq("nouveau_statut", "envoye_client").limit(5000),
  ]);
  const barres = t.map((x) => ({ ...x, n: 0 }));
  for (const c of nouveaux) {
    const ts = Date.parse(c.created_at);
    const b = barres.find((x) => ts >= x.debut && ts < x.fin);
    if (b) b.n++;
  }
  const sources = Object.entries(nouveaux.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.source]: (acc[c.source] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const parStatut = (props ?? []).reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.statut]: (acc[p.statut] ?? 0) + 1 }), {});
  const ms = (missions ?? []).reduce<Record<string, number>>((acc, m) => ({ ...acc, [m.statut]: (acc[m.statut] ?? 0) + 1 }), {});
  // Délai entre la création d'une mission et le premier profil envoyé au client.
  const creation = new Map((missions ?? []).map((m) => [m.id, Date.parse(m.created_at)]));
  const premierEnvoi = new Map<string, number>();
  for (const h of historique ?? []) {
    const id = (h.propositions as unknown as { mission_id: string } | null)?.mission_id;
    if (!id) continue;
    const ts = Date.parse(h.created_at);
    if (!premierEnvoi.has(id) || ts < premierEnvoi.get(id)!) premierEnvoi.set(id, ts);
  }
  const delais = [...premierEnvoi].filter(([id]) => creation.has(id)).map(([id, ts]) => (ts - creation.get(id)!) / JOUR);
  return {
    periode, barres, sources, parStatut, missions: ms,
    total: nouveaux.length,
    delaiMoyen: delais.length ? delais.reduce((s, d) => s + d, 0) / delais.length : null,
  };
}
