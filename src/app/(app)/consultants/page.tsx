import Link from "next/link";
import { exigerUtilisateur } from "@/lib/acces";
import { champsParEntete } from "@/lib/import/excel";
import { lirePageTableau, type CriteresTableau } from "@/lib/tableau/page";
import { etatEntete } from "@/lib/entete/etat";
import TableauExcel, { type ChiffresConsultants } from "./tableau-excel";
import { Onglets } from "./onglets";
import ListeCollective from "./collective";

/** Vues de l'écran Consultants : toute la base, ou les arrivées du jour (email, SharePoint). Les métiers se filtrent par la colonne « Domaine ». */
const VUES = [{ cle: "", nom: "Toute la base" }, { cle: "email_jour", nom: "Reçus par email aujourd'hui" }, { cle: "sharepoint_jour", nom: "Ajoutés depuis SharePoint aujourd'hui" }];

/**
 * Écran Consultants : la première page (50 lignes) est préparée ici et affichée tout de suite ;
 * recherche, filtres, tri et pages suivantes sont demandés à la base au fur et à mesure (jamais toute la base).
 */

export default async function TableauDeSuivi({ searchParams }: { searchParams: Promise<{ vue?: string; onglet?: string; page?: string }> }) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const { vue, onglet: ongletDemande, page } = await searchParams;
  if (ongletDemande === "collective") {
    const { count } = await supabase.from("imports_collective").select("application_id", { count: "exact", head: true });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="titre-page">Consultants</h1>
          <Onglets actif="collective" nombre={count} />
        </div>
        <ListeCollective supabase={supabase} page={Math.max(0, Number(page) || 0)} />
      </div>
    );
  }
  const { data: onglet } = await supabase.from("tableau_onglets").select("id, entetes").eq("principal", true).maybeSingle();

  if (!onglet) {
    return (
      <div className="space-y-4">
        <h1 className="titre-page">Consultants</h1>
        <div className="carte p-8 text-center text-zinc-600">
          <p>Le tableau n&apos;est pas encore chargé.</p>
          {utilisateur.role === "admin" ? (
            <p className="mt-2">
              Le fichier de suivi est relu chaque nuit ; vérifiez sa synchronisation dans{" "}
              <Link href="/parametres/synchronisations" className="font-medium text-marque-700 underline">Paramètres → Synchronisations</Link>.
            </p>
          ) : (
            <p className="mt-2">Le fichier de suivi sera chargé lors de la prochaine synchronisation.</p>
          )}
        </div>
      </div>
    );
  }
  const entetes = onglet.entetes as string[];
  const champs = champsParEntete(entetes, entetes);
  // Tri par défaut : ordre alphabétique des prénoms.
  const colonnePrenom = Object.entries(champs).find(([, c]) => c === "prenom")?.[0];
  const criteres: CriteresTableau = {
    filtres: {}, recherche: "", tri: colonnePrenom ? { colonne: colonnePrenom, sens: "asc" } : null,
    // Onglet « Dispo immédiate » et lien « profils récents » du tableau de bord : filtres rapides déjà posés.
    rapides: vue === "dispo" ? ["disponibles"] : vue === "semaine" ? ["semaine"] : [],
    vue: vue === "email_jour" || vue === "sharepoint_jour" ? vue : "", avecCV: true, page: 0,
  };
  const [premiere, { data: chiffres }, { count: collective }, entete] = await Promise.all([
    lirePageTableau(supabase, criteres),
    supabase.rpc("consultants_chiffres"),
    supabase.from("imports_collective").select("application_id", { count: "exact", head: true }),
    etatEntete().catch(() => null),
  ]);
  const c = (chiffres ?? {}) as Partial<ChiffresConsultants>;
  return (
    <TableauExcel key={vue ?? ""} vues={VUES} criteresInitiaux={criteres} premiere={premiere} ongletId={onglet.id} entetes={entetes} champs={champs} estAdmin={utilisateur.role === "admin"}
      chiffres={{ dispo30: c.dispo30 ?? null, dispo_maintenant: c.dispo_maintenant ?? null, tjm_moyen: c.tjm_moyen ?? null, tjm_nombre: c.tjm_nombre ?? null, missions: entete?.missions ?? null, collective: collective ?? null, dossiers_complets: c.dossiers_complets ?? null, dossiers_total: c.dossiers_total ?? null }} />
  );
}
