import Link from "next/link";
import { etatEntete } from "@/lib/entete/etat";
import { IconeEclair } from "./icones";
import RechercheRapide from "./recherche-rapide";
import ActionRapide from "./action-rapide";

/** Alerte quand la dépense IA du jour dépasse 2 $ (décision du 02/12/2026 ; plafond du jour : 4 $). */
const SEUIL_ALERTE_IA_JOUR = 2;

/**
 * Bandeau du haut (maquettes du 29/11/2026) : recherche rapide (⌘K), état des synchronisations, dépense IA du mois
 * (vraies données) et bouton « Action rapide ». Ordinateur seulement (le téléphone garde sa barre).
 */
export default async function BarreHaut({ estAdmin }: { estAdmin: boolean }) {
  const e = await etatEntete().catch(() => null);
  return (
    <div className="sticky top-0 z-20 hidden items-center gap-3 border-b border-[#e8edf7] bg-white/90 px-8 py-3 backdrop-blur lg:flex print:!hidden">
      <RechercheRapide />
      <div className="flex-1" />
      {e?.syncOk != null && (
        <Link href={estAdmin ? "/parametres/synchronisations" : "#"} title="État des synchronisations de la nuit et de l'heure"
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ${e.syncOk ? "bg-[#ecfdf3] text-[#15803d] ring-[#bbf7d0]" : "bg-[#fef3c7] text-[#b45309] ring-[#fde68a]"}`}>
          <span className={`h-2 w-2 rounded-full ${e.syncOk ? "bg-emerald-500" : "bg-amber-500"}`} />
          {e.syncOk ? "Sync Trello & SharePoint" : "Synchronisation à vérifier"}
        </Link>
      )}
      {e?.iaMois != null && (
        <Link href={estAdmin ? "/parametres/couts" : "#"} title="Dépense IA du mois / plafond du mois"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#eef4ff] px-3.5 py-1.5 text-sm text-slate-600 ring-1 ring-[#dbe7ff]">
          <IconeEclair className="h-4 w-4 text-marque-600" />
          IA : <span className="font-mono font-bold text-nuit">{e.iaMois.toFixed(2)} $</span><span className="font-mono text-xs text-slate-400">/ {Math.round(e.iaPlafond ?? 0)}$</span>
        </Link>
      )}
      {e?.iaJour != null && e.iaJour > SEUIL_ALERTE_IA_JOUR && (
        <Link href={estAdmin ? "/parametres/couts" : "#"} title="Alerte (règle du 02/12/2026) : la dépense IA du jour dépasse 2 $ (plafond du jour : 4 $)"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-3.5 py-1.5 text-sm font-semibold text-[#b45309] ring-1 ring-[#fde68a]">
          ⚠ IA aujourd&apos;hui : <span className="font-mono">{e.iaJour.toFixed(2)} $</span> (plus de 2 $)
        </Link>
      )}
      <ActionRapide />
    </div>
  );
}
