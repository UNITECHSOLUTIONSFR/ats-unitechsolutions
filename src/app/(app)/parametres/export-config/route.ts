import { NextResponse } from "next/server";
import { clientSupabaseServeur, utilisateurConnecte } from "@/lib/supabase/serveur";
import { clientSupabaseAdmin } from "@/lib/supabase/admin";

/** Réglages exportés : ceux que l'équipe peut vouloir garder ou comparer. Jamais aucun secret (clés, jetons, mots de passe). */
const REGLAGES = [
  "plafond_ia_jour_usd", "plafond_ia_mensuel_usd", "ponderations_score", "seuil_alerte_nouvelle_fiche", "seuil_association_word_pdf",
  "disponibilite_ancienne_jours", "purge_mois_sans_contact", "cv_unitech_depot_metier", "matching_lecture_ia",
  "matching_v2", "matching_v3", "matching_v4", "matching_v5",
];

/** Export de la configuration (administrateurs, journalisé) : réglages de l'outil et horaires des tâches automatiques, au format JSON. */
export async function GET() {
  const [utilisateur, supabase] = await Promise.all([utilisateurConnecte(), clientSupabaseServeur()]);
  if (!utilisateur || !supabase || utilisateur.role !== "admin") return new NextResponse("Réservé aux administrateurs.", { status: 403 });
  const [{ data: reglages }, { data: taches }] = await Promise.all([
    supabase.from("reglages").select("cle, valeur").in("cle", REGLAGES),
    clientSupabaseAdmin().rpc("taches_planifiees_resume").then((r) => r, () => ({ data: null })),
  ]);
  const contenu = {
    exporte_le: new Date().toISOString(),
    reglages: Object.fromEntries((reglages ?? []).map((r) => [r.cle, r.valeur])),
    taches_automatiques: taches ?? "non disponible",
  };
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "export", consultant_id: null, details: { configuration: true } });
  return new NextResponse(JSON.stringify(contenu, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="configuration-ats-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
