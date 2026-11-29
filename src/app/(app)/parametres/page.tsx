import Link from "next/link";
import { COULEURS, SECTIONS } from "@/lib/parametres/sections";
import { exigerAdmin } from "@/lib/acces-admin";
import { etatEntete } from "@/lib/entete/etat";
import { BoutonBientot } from "../bientot";

const GROUPES: Record<string, string> = { "Équipe": "Équipe et sécurité", "Données": "Données et intégrations", "Automatisations": "Automatisations et suivi", "Conformité": "Conformité (RGPD)" };

/** Accueil des paramètres (maquette du 29/11/2026) : état général, puis une carte par section, regroupées par thème. */
export default async function Parametres() {
  const { utilisateur, supabase } = await exigerAdmin();
  const [etat, { count: actifs }] = await Promise.all([
    etatEntete().catch(() => null),
    supabase.from("utilisateurs").select("id", { count: "exact", head: true }).eq("actif", true),
  ]);
  const groupes = [...new Set(SECTIONS.map((s) => s.groupe))];
  const nom = utilisateur.nomAffiche ?? utilisateur.email;
  const initiales = nom.split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-bold leading-tight tracking-[-0.03em] text-nuit">Paramètres</h1>
          <p className="mt-1 text-sm text-slate-500">Réglages de l&apos;outil, des connexions (Trello, SharePoint, emails) et des données. Réservé aux administrateurs.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-[#e2e8f0]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-marque-600 text-xs font-bold text-white">{initiales}</span>
            <div className="text-sm"><div className="font-semibold text-nuit">{nom}</div><div className="font-mono text-[11px] text-slate-500">Administrateur</div></div>
          </div>
          <Link href="/parametres/synchronisations" className="bouton-primaire">⟳ Synchronisations</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Etat titre="Tâches automatiques" valeur={etat?.syncOk === null || !etat ? "—" : etat.syncOk ? "Toutes réussies" : "À vérifier"} icone="☁" lien="/parametres/sante" alerte={etat?.syncOk === false} />
        <Etat titre="Consultants" valeur={etat ? etat.consultants.toLocaleString("fr-FR") : "—"} icone="▤" lien="/consultants" />
        <Etat titre="Utilisateurs actifs" valeur={actifs === null ? "—" : String(actifs)} icone="👥" lien="/parametres/utilisateurs" />
        <Etat titre="Dépense IA du mois" valeur={etat?.iaMois != null ? <>{etat.iaMois.toFixed(2)} $<span className="text-sm font-medium text-slate-400"> / {etat.iaPlafond ?? "—"} $</span></> : "—"} icone="↗" lien="/parametres/couts" />
      </div>

      {groupes.map((g) => (
        <section key={g} className="space-y-3">
          <h2 className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-600"><span className={`h-2.5 w-2.5 rounded-full ${COULEURS[g].liseré}`} />{GROUPES[g] ?? g}<span className="h-px flex-1 bg-[#e2e8f0]" /></h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {SECTIONS.filter((s) => s.groupe === g).map((s) => (
              <Link key={s.href} href={s.href} className="carte-interactive group relative flex flex-col overflow-hidden p-5">
                <span className={`absolute inset-y-0 left-0 w-1 ${COULEURS[g].liseré}`} />
                <div className="flex items-start justify-between gap-2">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${COULEURS[g].fond} text-xl text-white`} aria-hidden>{s.icone}</span>
                  <span className="flex items-center gap-2">
                    {s.etiquette && <span className="rounded-md bg-[#eef4ff] px-2 py-0.5 font-mono text-[11px] text-marque-700">{s.etiquette}</span>}
                    <span className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-nuit">→</span>
                  </span>
                </div>
                <div className="mt-4 text-lg font-bold text-nuit">{s.titre}</div>
                <p className="mt-1 text-sm text-slate-500">{s.texte}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* Vérité (décision 4 du 29/11/2026) : hébergement réel, pas de certification inventée. */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#f5f8ff] px-5 py-4 ring-1 ring-[#dbe7ff]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-marque-600 ring-1 ring-[#dbe7ff]">⟲</span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold text-nuit">Hébergement et sauvegardes</div>
          <div className="text-slate-600">Base Supabase à Londres (Royaume-Uni, pays reconnu par le RGPD), sauvegardée chaque jour par Supabase ; fichiers dans votre SharePoint ; application sur Vercel (Londres).</div>
        </div>
        <BoutonBientot className="bouton-secondaire">Exporter la configuration</BoutonBientot>
      </div>
    </div>
  );
}

function Etat({ titre, valeur, icone, lien, alerte }: { titre: string; valeur: React.ReactNode; icone: string; lien: string; alerte?: boolean }) {
  return (
    <Link href={lien} className="carte-interactive flex items-center justify-between gap-3 p-4">
      <div>
        <div className="text-xs font-semibold text-slate-500">{titre}</div>
        <div className={`mt-1 text-xl font-bold tabular-nums ${alerte ? "text-amber-700" : "text-nuit"}`}>{valeur}</div>
      </div>
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${alerte ? "bg-amber-50 text-amber-600" : "bg-[#eef4ff] text-marque-600"}`}>{icone}</span>
    </Link>
  );
}
