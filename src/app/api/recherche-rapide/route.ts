import { NextResponse, type NextRequest } from "next/server";
import { clientSupabaseServeur, utilisateurConnecte } from "@/lib/supabase/serveur";
import { lirePageTableau } from "@/lib/tableau/page";

const sansAccents = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Recherche rapide du bandeau (30/11/2026) : consultants trouvés par nom, prénom, trigramme, email ou téléphone (même
 * recherche que la liste Consultants, faite par la base) et missions ouvertes trouvées par intitulé ou client.
 */
export async function GET(requete: NextRequest) {
  const [utilisateur, supabase] = await Promise.all([utilisateurConnecte(), clientSupabaseServeur()]);
  if (!utilisateur || !supabase) return new NextResponse("Non autorisé", { status: 401 });
  const q = (requete.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ consultants: [], missions: [] });
  try {
    const [page, { data: missions }] = await Promise.all([
      lirePageTableau(supabase, { filtres: {}, recherche: q, tri: null, rapides: [], vue: "", avecCV: false, page: 0 }),
      supabase.from("missions").select("id, intitule, client, statut").in("statut", ["ouverte", "chez_client", "en_pause"]).order("created_at", { ascending: false }).limit(200),
    ]);
    const ids = [...new Set(page.lignes.map((l) => l.consultant_id).filter((x): x is string => !!x))].slice(0, 6);
    const { data: fiches } = ids.length ? await supabase.from("consultants").select("id, prenom, nom, trigramme, intitule_poste").in("id", ids) : { data: [] };
    const parId = new Map((fiches ?? []).map((f) => [f.id, f]));
    const mots = sansAccents(q).split(/\s+/).filter(Boolean);
    return NextResponse.json({
      consultants: ids.map((id) => parId.get(id)).filter(Boolean),
      missions: (missions ?? []).filter((m) => { const t = sansAccents(`${m.intitule} ${m.client ?? ""}`); return mots.every((w) => t.includes(w)); }).slice(0, 4),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("Recherche rapide :", (e as Error).message);
    return NextResponse.json({ consultants: [], missions: [] });
  }
}
