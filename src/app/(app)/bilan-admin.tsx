import Link from "next/link";
import { exigerUtilisateur } from "@/lib/acces";
import { chargerBilanAdmin, type Echeance, type Etat } from "@/lib/admin/bilan";

const ETATS: Record<Etat, { texte: string; classe: string; icone: string }> = {
  ok: { texte: "OK", classe: "pastille pastille-vert", icone: "✓" },
  retard: { texte: "En retard", classe: "pastille pastille-orange", icone: "!" },
  echec: { texte: "Échec", classe: "pastille pastille-rouge", icone: "✕" },
};

/** Bilan du jour (administrateurs) : tâches automatiques, échéances des secrets, consommation de l'IA. */
export default async function BilanAdmin() {
  const { supabase } = await exigerUtilisateur();
  const b = await chargerBilanAdmin(supabase);
  const aSurveiller = b.echeances.filter((e) => e.niveau !== "ok" && e.niveau !== "inconnu");
  const sansDate = b.echeances.filter((e) => e.niveau === "inconnu").length;
  const lienProblemes = b.taches.some((t) => t.etat !== "ok") ? "/parametres/synchronisations"
    : aSurveiller.length ? "/parametres/echeances"
    : !b.secoursPret ? "/parametres/sante" : "/parametres/couts";
  const part = Math.min(100, (b.ia.mois / Math.max(b.ia.plafond, 0.01)) * 100);

  return (
    <section className={`carte p-6 ${b.problemes ? "ring-1 ring-amber-200" : ""}`}>
      {/* En-tête (maquette du 29/11/2026) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-nuit text-white" aria-hidden>⚙</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-bold uppercase tracking-wide text-nuit">Bilan du jour · Administrateur</h2>
              {b.secoursPret
                ? <span className="pastille pastille-vert">● Planificateur Supabase actif</span>
                : <Link href="/parametres/sante" className="pastille pastille-orange">Planificateur : clé à enregistrer →</Link>}
            </div>
            <p className="text-sm text-slate-500">Tâches automatiques (CV, emails, Excel) et consommation de l&apos;IA</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {b.problemes
            ? <Link href={lienProblemes} className="pastille pastille-orange px-3 py-1.5 text-sm hover:brightness-95" title="Aller corriger">⚠ {b.problemes} point(s) à regarder ›</Link>
            : <span className="pastille pastille-vert px-3 py-1.5 text-sm">✓ Tout fonctionne</span>}
          <Link href="/parametres/sante" className="text-sm font-semibold text-marque-600 hover:underline">Bilan de santé →</Link>
        </div>
      </div>

      <div className="mt-5 grid gap-3 border-t border-[#eef2ff] pt-5 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
        {b.taches.map((t) => (
          <div key={t.nom} className="rounded-xl bg-[#fbfcff] p-4 ring-1 ring-[#eef2ff]">
            <div className="flex items-start justify-between gap-2">
              <span className="truncate text-sm font-semibold text-nuit">{t.libelle}</span>
              {t.etat === "ok"
                ? <span className={`${ETATS[t.etat].classe} shrink-0`}>{ETATS[t.etat].icone} {ETATS[t.etat].texte}</span>
                : <Link href="/parametres/synchronisations" title="Voir le détail et relancer la tâche" className={`${ETATS[t.etat].classe} shrink-0 hover:brightness-95`}>{ETATS[t.etat].icone} {ETATS[t.etat].texte} →</Link>}
            </div>
            <p className="mt-1.5 text-sm text-slate-500">{t.derniereReussite ? `Réussie ${quand(t.derniereReussite)}` : "Jamais réussie"}</p>
          </div>
        ))}
        {/* Consommation de l'IA */}
        <Link href="/parametres/couts" className="rounded-xl bg-[#f5f8ff] p-4 ring-1 ring-[#dbe7ff] transition hover:ring-marque-300">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-nuit">Consommation IA</span>
            <span className="text-sm font-semibold text-marque-600">{part.toFixed(0)} % du plafond</span>
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-[#dbe7ff]"><div className={`h-1.5 rounded-full ${part >= 80 ? "bg-amber-500" : "bg-marque-600"}`} style={{ width: `${Math.max(part, 2)}%` }} /></div>
          <div className="mt-2.5 grid grid-cols-3 gap-1 text-xs text-slate-500">
            <span>Aujourd&apos;hui<br /><b className="text-nuit">{b.ia.jour.toFixed(2)} $</b></span>
            <span>7 j<br /><b className="text-nuit">{b.ia.semaine.toFixed(2)} $</b></span>
            <span>Mois<br /><b className="text-marque-600">{b.ia.mois.toFixed(2)} $ / {b.ia.plafond} $</b></span>
          </div>
        </Link>
      </div>

      {/* Échéances des secrets : seulement s'il y a quelque chose à faire */}
      {(aSurveiller.length > 0 || sansDate > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-nuit">Échéances des secrets :</span>
          {aSurveiller.map((e) => <Link key={e.id} href="/parametres/echeances" className="inline-flex items-center gap-1.5 hover:underline"><span className="text-slate-600">{e.nom}</span><PastilleEcheance e={e} /></Link>)}
          {sansDate > 0 && <Link href="/parametres/echeances" className="pastille pastille-orange">{sansDate} date(s) à renseigner</Link>}
        </div>
      )}
    </section>
  );
}

export function PastilleEcheance({ e }: { e: Echeance }) {
  if (e.niveau === "inconnu") return <span className="pastille shrink-0">Date à renseigner</span>;
  const date = new Date(`${e.expireLe}T12:00:00`).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  if (e.niveau === "expire") return <span className="pastille pastille-rouge shrink-0">Expiré le {date}</span>;
  const classe = e.niveau === "urgent" ? "pastille pastille-rouge" : e.niveau === "bientot" ? "pastille pastille-orange" : "pastille pastille-vert";
  return <span className={`${classe} shrink-0`}>{date} · {e.joursRestants} j</span>;
}

/** « aujourd'hui à 02:01 », « hier à 02:01 » ou « le 08/11 à 02:01 ». */
function quand(iso: string): string {
  const d = new Date(iso);
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const jour = (x: Date) => x.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const auj = new Date(Date.now());
  const hier = new Date(auj.getTime() - 86_400_000);
  if (jour(d) === jour(auj)) return `aujourd'hui à ${heure}`;
  if (jour(d) === jour(hier)) return `hier à ${heure}`;
  return `le ${d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" })} à ${heure}`;
}
