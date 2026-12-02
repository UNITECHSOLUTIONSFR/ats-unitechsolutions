import "server-only";
import { unstable_cache } from "next/cache";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";
import { chargerBilanAdmin } from "@/lib/admin/bilan";
import { statsAccueil } from "@/lib/accueil/stats";

/**
 * Bandeau du haut et menu (refonte visuelle du 29/11/2026) : nombre de consultants et de missions ouvertes, état des
 * synchronisations (Trello, SharePoint, emails, Excel) et dépense IA du mois. Vraies données, relues au plus toutes les 2 minutes.
 */
export const etatEntete = unstable_cache(async () => {
  const [stats, bilan] = await Promise.all([statsAccueil(), chargerBilanAdmin(clientSupabaseAdmin()).catch(() => null)]);
  return {
    consultants: stats.consultants,
    missions: stats.missionsOuvertes,
    syncOk: bilan ? bilan.taches.every((t) => t.etat === "ok") : null,
    iaMois: bilan?.ia.mois ?? null,
    iaJour: bilan?.ia.jour ?? null,
    iaPlafond: bilan?.ia.plafond ?? null,
  };
}, ["etat-entete-v1"], { revalidate: 120, tags: ["accueil"] });

/** 7 899 → « 7.9k » (comme les maquettes). */
export function compteCourt(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n);
}
