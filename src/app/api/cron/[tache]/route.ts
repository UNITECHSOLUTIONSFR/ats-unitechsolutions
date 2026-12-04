import { after, NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { recalculerEnAttente } from "@/lib/matching/stockage";
import { actualiserProjection, actualiserProjectionSiChangement } from "@/lib/tableau/projection";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";
import { autorisationTachesValide } from "@/lib/securite/secret";
import { controleDeNuit, doitEnchainer } from "@/lib/sync/rythme";
import { poursuivreEnvoi } from "@/lib/relance/declenchement";
import { executerTache, TACHES, type NomTache } from "@/lib/sync/taches";

// Tâches planifiées (vercel.json) : jusqu'à 5 minutes chacune.
export const maxDuration = 300;

/** Appelée par les planificateurs (GitHub, Supabase), qui envoient « Authorization: Bearer CRON_SECRET ». Toute autre requête est refusée. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ tache: string }> }) {
  if (!autorisationTachesValide(request.headers.get("authorization"))) {
    return new NextResponse("Non autorisé", { status: 401 });
  }
  const { tache } = await params;
  // Classements des missions (toutes les 10 minutes) : seulement ce qui est à refaire, sans trace dans le journal des tâches.
  if (tache === "matching") {
    // Par sécurité, la projection de l'écran Consultants est aussi remise à jour (seules les lignes changées sont réécrites).
    // Une fois par heure seulement (chaque modification la met déjà à jour) : elle relit tout le tableau.
    // Contrôle complet de la liste des consultants une fois par nuit (vers 3 h, heure de Paris) : chaque modification la
    // met déjà à jour ; l'ancien contrôle horaire relisait toute la base pour rien (audit du 23/11/2026, point 2).
    const projection = controleDeNuit() ? await actualiserProjection().catch((e) => ({ erreur: (e as Error).message })) : "contrôle de nuit seulement";
    // Outil propre (29/11/2026) : seul le matching par le sens tourne ; les étapes des anciens matchings (découpage des CV,
    // empreintes d'expériences, tests de référence, aperçus) ne sont plus lancées.
    const admin = clientSupabaseAdmin();
    const classements = await recalculerEnAttente(admin, 240_000);
    // Lecture « en une fois » (règle du 02/12/2026) : tant qu'il reste des missions à lire et que rien n'a bloqué (plafond IA,
    // panne), un nouveau passage est lancé aussitôt, sans attendre l'horaire suivant.
    if (doitEnchainer(classements)) {
      after(async () => { await admin.rpc("lancer_tache_planifiee", { p_tache: "matching" }); });
    }
    return NextResponse.json({ classements, projection });
  }
  // Candidats Collective : CV passés par le circuit normal (file d'attente imports_collective).
  if (tache === "collective") {
    const { traiterImportsCollective } = await import("@/lib/collective/import");
    return NextResponse.json(await traiterImportsCollective(clientSupabaseAdmin()));
  }
  if (!(tache in TACHES)) return new NextResponse("Tâche inconnue", { status: 404 });
  const supabase = clientSupabaseAdmin();
  // Tâches planifiées (GitHub ou Supabase) : pas de double passage. La relance, lancée par un administrateur, n'est pas concernée.
  const r = await executerTache(tache as NomTache, supabase, { planifiee: tache !== "relance" });
  // Nouvelles fiches possibles : accueil rafraîchi et projection de l'écran Consultants mise à jour après la réponse.
  // Les classements des missions, rangés dans la base, sont refaits par la tâche « matching ».
  if (tache !== "relance") revalidateTag("accueil", "max");
  // Seulement si quelque chose a changé (26/11/2026) : la tâche emails, chaque heure, relisait toute la liste pour rien.
  if (tache === "excel" || tache === "excel_lecture" || tache === "emails" || tache === "cv") after(() => actualiserProjectionSiChangement().then(() => undefined).catch(() => undefined));
  // Relance lancée par un administrateur : tant qu'il reste des emails à envoyer, l'appel suivant est enchaîné.
  if (tache === "relance" && r.ok && Number(r.rapport.envoyes ?? 0) > 0) after(poursuivreEnvoi);
  return NextResponse.json(r, { status: r.ok ? 200 : 500 });
}
