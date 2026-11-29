import { exigerUtilisateur } from "@/lib/acces";
import { profilsRecents } from "@/lib/recherche/moteur";
import Recherche from "./recherche";

export const metadata = { title: "Recherche" };

/** Section « Recherche » : dialogue en haut ; dès l'arrivée, filtres et profils récents ; puis classement selon la demande. */
export default async function PageRecherche({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await exigerUtilisateur();
  const recents = await profilsRecents(supabase);
  // Recherche rapide (⌘K) depuis le bandeau du haut : la demande arrive dans l'adresse.
  const { q } = await searchParams;
  return <Recherche key={q ?? ""} recents={recents} demandeInitiale={q?.slice(0, 500)} />;
}
