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
  if (tache !== "matching" && tache !== "collective" && !(tache in TACHES)) return new NextResponse("Tâche inconnue", { status: 404 });
  // Relance des disponibilités (lancée par un administrateur) : traitée en direct, comme avant.
  if (tache === "relance") {
    const r = await executerTache("relance", clientSupabaseAdmin(), { planifiee: false });
    if (r.ok && Number(r.rapport.envoyes ?? 0) > 0) after(poursuivreEnvoi);
    return NextResponse.json(r, { status: r.ok ? 200 : 500 });
  }
  // Toutes les autres tâches (04/12/2026) : réponse « tâche reçue » tout de suite, travail fait juste après. La base n'attend
  // plus plusieurs minutes une réponse (connexion coupée = fausse erreur « HTTP2 framing ») ; le résultat de chaque passage
  // est rangé dans la base (journal des tâches, ou réglage « <tâche>_dernier_passage »).
  after(() => executerEnArrierePlan(tache).catch((e) => console.error(`Tâche ${tache} :`, (e as Error).message)));
  return NextResponse.json({ recue: tache, le: new Date().toISOString() }, { status: 202 });
}

async function executerEnArrierePlan(tache: string): Promise<void> {
  const admin = clientSupabaseAdmin();
  const ranger = (cle: string, valeur: unknown) => admin.from("reglages").upsert({ cle, valeur: { fin: new Date().toISOString(), ...(valeur as object) } });
  if (tache === "matching") {
    // Contrôle complet de la liste des consultants une fois par nuit (3 h, heure de Paris) ; chaque modification la met déjà à jour.
    const projection = controleDeNuit() ? await actualiserProjection().catch((e) => ({ erreur: (e as Error).message })) : "contrôle de nuit seulement";
    const classements = await recalculerEnAttente(admin, 240_000);
    await ranger("matching_dernier_passage", { classements, projection });
    // Lecture « en une fois » (règle du 02/12/2026) : tant qu'il reste des missions à lire et que rien n'a bloqué, on enchaîne.
    if (doitEnchainer(classements)) await admin.rpc("lancer_tache_planifiee", { p_tache: "matching" });
    return;
  }
  if (tache === "collective") {
    const { traiterImportsCollective } = await import("@/lib/collective/import");
    await ranger("collective_dernier_passage", { resultat: await traiterImportsCollective(admin) });
    return;
  }
  // Tâches planifiées : pas de double passage ; résultat rangé dans le journal des tâches (table executions).
  await executerTache(tache as NomTache, admin, { planifiee: true });
  revalidateTag("accueil", "max");
  // Seulement si quelque chose a changé (26/11/2026).
  if (tache === "excel" || tache === "excel_lecture" || tache === "emails" || tache === "cv") await actualiserProjectionSiChangement().catch(() => undefined);
}
