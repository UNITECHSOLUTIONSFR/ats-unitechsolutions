import { exigerUtilisateur } from "@/lib/acces";
import { lireTout } from "@/lib/supabase/pages";

import Link from "next/link";
import { BoutonBientot } from "../bientot";

const SOURCES: Record<string, string> = { email: "Candidatures reçues par email", sharepoint: "CV déposés dans SharePoint", manuel: "Saisie à la main", api: "Collective (API)", import_annexe: "Import de fichier" };
const COULEURS = ["bg-marque-600", "bg-[#3b82f6]", "bg-slate-500", "bg-[#a5b4fc]", "bg-slate-300"];
const ETAPES: [string, string, string][] = [["propose", "Proposés à la mission", "Profils mis en avant pour une mission"], ["appele", "Appelés", "Premier échange avec le consultant"],
  ["envoye_client", "Envoyés au client", "Dossier transmis au client"], ["retenu", "Retenus", "Choisis par le client"], ["refuse", "Refusés", "Écartés par le client ou le consultant"]];
const SEMAINES = 12;

/** Statistiques simples : arrivée des profils, sources, suivi des propositions, missions. */
export default async function Statistiques() {
  const { supabase } = await exigerUtilisateur();
  const maintenant = instant();
  const debut = lundi(maintenant - (SEMAINES - 1) * 7 * 86_400_000);
  const [nouveaux, { data: props }, { data: missions }, { data: historique }] = await Promise.all([
    lireTout<{ created_at: string; source: string }>((a, b) => supabase.from("consultants").select("created_at, source").neq("source", "import_excel").gte("created_at", new Date(debut).toISOString()).range(a, b)),
    supabase.from("propositions").select("statut").limit(10000),
    supabase.from("missions").select("id, statut, created_at"),
    supabase.from("propositions_historique").select("nouveau_statut, created_at, propositions(mission_id)").eq("nouveau_statut", "envoye_client").limit(5000),
  ]);

  // Nouveaux profils par semaine (lundi → dimanche)
  const semaines = Array.from({ length: SEMAINES }, (_, i) => ({ debut: debut + i * 7 * 86_400_000, n: 0 }));
  for (const c of nouveaux) {
    const i = Math.floor((Date.parse(c.created_at) - debut) / (7 * 86_400_000));
    if (i >= 0 && i < SEMAINES) semaines[i].n++;
  }
  const maxSemaine = Math.max(1, ...semaines.map((s) => s.n));
  const sources = Object.entries(nouveaux.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.source]: (acc[c.source] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const parStatut = (props ?? []).reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.statut]: (acc[p.statut] ?? 0) + 1 }), {});
  const maxStatut = Math.max(1, ...Object.values(parStatut));
  const ms = (missions ?? []).reduce<Record<string, number>>((acc, m) => ({ ...acc, [m.statut]: (acc[m.statut] ?? 0) + 1 }), {});
  // Délai entre la création d'une mission et le premier profil envoyé au client
  const creation = new Map((missions ?? []).map((m) => [m.id, Date.parse(m.created_at)]));
  const premierEnvoi = new Map<string, number>();
  for (const h of historique ?? []) {
    const id = (h.propositions as unknown as { mission_id: string } | null)?.mission_id;
    if (!id) continue;
    const t = Date.parse(h.created_at);
    if (!premierEnvoi.has(id) || t < premierEnvoi.get(id)!) premierEnvoi.set(id, t);
  }
  const delais = [...premierEnvoi].filter(([id]) => creation.has(id)).map(([id, t]) => (t - creation.get(id)!) / 86_400_000);
  const delaiMoyen = delais.length ? delais.reduce((s, d) => s + d, 0) / delais.length : null;
  const total30 = nouveaux.filter((c) => Date.parse(c.created_at) > maintenant - 30 * 86_400_000).length;

  const moyenne = semaines.reduce((t, x) => t + x.n, 0) / SEMAINES;
  const pic = semaines.reduce((m, x) => (x.n > m.n ? x : m), semaines[0]);
  const totalSources = sources.reduce((t, [, n]) => t + n, 0);
  const jourMois = (t: number) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" });

  return (
    <div className="space-y-6">
      {/* En-tête (maquette du 29/11/2026) ; période, export et rapport PDF : prévus, pas encore actifs. */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-bold leading-tight tracking-[-0.03em] text-nuit">Statistiques</h1>
          <p className="mt-1 text-sm text-slate-500">Profils arrivés hors import initial, suivi des propositions et missions.</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex rounded-xl bg-[#eef2fb] p-1 text-sm font-semibold">
            <span className="rounded-lg bg-white px-3 py-1.5 text-marque-600 shadow-sm">12 dernières semaines</span>
            <BoutonBientot className="rounded-lg px-3 py-1.5 text-slate-500">Ce trimestre</BoutonBientot>
            <BoutonBientot className="rounded-lg px-3 py-1.5 text-slate-500">Cette année</BoutonBientot>
          </div>
          <div className="flex gap-2">
            <BoutonBientot className="bouton-secondaire">⤓ Export</BoutonBientot>
            <BoutonBientot className="bouton-primaire">▤ Rapport PDF</BoutonBientot>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tuile titre="Nouveaux profils" icone="👤" valeur={total30.toLocaleString("fr-FR")} detail="30 derniers jours (hors import initial)" />
        <Tuile titre="Missions" icone="▤" valeur={<>{ms.ouverte ?? 0}<span className="text-slate-300"> / </span>{ms.pourvue ?? 0}</>} detail={`${ms.ouverte ?? 0} ouvertes · ${ms.pourvue ?? 0} pourvues`} />
        <Tuile titre="Retenus par un client" icone="✓" valeur={String(parStatut.retenu ?? 0)} detail="Profils retenus, toutes missions" />
        <Tuile titre="Délai moyen 1er envoi" icone="⏱" valeur={delaiMoyen === null ? "—" : `${delaiMoyen.toFixed(1)} j`} detail={delaiMoyen === null ? "Pas encore de profil envoyé au client" : "De la mission au premier profil envoyé"} />
      </div>

      <section className="carte p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-nuit">Nouveaux profils par semaine <span className="rounded-md bg-[#eef4ff] px-2 py-0.5 font-mono text-[11px] text-marque-700">{SEMAINES} dernières semaines</span></h2>
            <p className="text-sm text-slate-500">Survolez une barre pour voir le nombre de profils</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-marque-600" />Profils par semaine</span>
            <span className="flex items-center gap-1.5"><span className="h-px w-4 border-t border-dashed border-slate-400" />Moyenne ({Math.round(moyenne).toLocaleString("fr-FR")}/sem.)</span>
            {pic.n > 0 && <span className="rounded-md bg-nuit px-2 py-1 font-mono text-white">Pic : sem. du {jourMois(pic.debut)} · {pic.n.toLocaleString("fr-FR")}</span>}
          </div>
        </div>
        <div className="relative mt-6 flex h-56 items-end gap-2" role="img" aria-label="Nouveaux profils par semaine">
          {moyenne > 0 && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-300" style={{ bottom: `${(moyenne / maxSemaine) * 100}%` }}>
            <span className="absolute -top-5 left-0 font-mono text-[11px] text-slate-400">Moyenne : {Math.round(moyenne)}</span>
          </div>}
          {semaines.map((s) => (
            <div key={s.debut} className="group relative flex h-full flex-1 flex-col justify-end" title={`Semaine du ${new Date(s.debut).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} : ${s.n} profil(s)`}>
              <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-nuit px-2 py-0.5 font-mono text-xs text-white group-hover:block">{s.n}</span>
              <div className={`rounded-t-md transition ${s === pic && s.n ? "bg-marque-600" : s.n > moyenne ? "bg-[#3b82f6]" : "bg-[#dbe4ff]"} group-hover:bg-marque-700`} style={{ height: `${(s.n / maxSemaine) * 100}%`, minHeight: 4 }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2 border-t border-slate-200 pt-2 font-mono text-[11px] tabular-nums text-slate-400">
          {semaines.map((s, i) => <span key={s.debut} className="flex-1 text-center">{i === SEMAINES - 1 ? "Cette sem." : i % 2 === 0 ? jourMois(s.debut) : ""}</span>)}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="carte p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-nuit">D&apos;où viennent les profils</h2>
              <p className="text-sm text-slate-500">Répartition des {SEMAINES} dernières semaines</p>
            </div>
            <span className="rounded-md bg-[#eef4ff] px-2 py-1 font-mono text-xs text-marque-700">{totalSources.toLocaleString("fr-FR")} au total</span>
          </div>
          {!sources.length ? <p className="mt-4 text-sm text-slate-500">Pas encore de données.</p> : (
            <ul className="mt-5 space-y-4 text-sm">
              {sources.map(([k, n], i) => (
                <li key={k}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-nuit"><span className={`h-2.5 w-2.5 rounded-full ${COULEURS[i % COULEURS.length]}`} />{SOURCES[k] ?? k}</span>
                    <span className="font-mono text-slate-700">{n.toLocaleString("fr-FR")} <span className="text-slate-400">({((n / Math.max(1, totalSources)) * 100).toFixed(1)} %)</span></span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${COULEURS[i % COULEURS.length]}`} style={{ width: `${(n / Math.max(1, totalSources)) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="carte p-6">
          <h2 className="text-lg font-bold text-nuit">Suivi des propositions</h2>
          <p className="text-sm text-slate-500">Statut actuel de chaque consultant suivi sur une mission</p>
          <ol className="mt-5 space-y-2.5">
            {ETAPES.map(([k, l, d], i) => {
              const n = parStatut[k] ?? 0;
              return (
                <li key={k} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ${n ? "bg-[#f5f8ff] ring-[#dbe7ff]" : "bg-slate-50 ring-slate-100"}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-bold ${n ? "bg-marque-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200"}`}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-nuit">{l}</div>
                    <div className="text-xs text-slate-500">{d}</div>
                  </div>
                  <div className="h-1.5 w-28 rounded-full bg-slate-200"><div className="h-full rounded-full bg-marque-600" style={{ width: `${(n / maxStatut) * 100}%` }} /></div>
                  <span className="w-8 text-right font-mono text-sm font-semibold text-nuit">{n}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex items-center justify-end border-t border-[#eef2ff] pt-3 text-sm">
            <Link href="/missions/kanban" className="font-semibold text-marque-600 hover:underline">Ouvrir le Kanban ›</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function Tuile({ titre, valeur, icone, detail }: { titre: string; valeur: React.ReactNode; icone: string; detail: string }) {
  return (
    <div className="carte relative overflow-hidden p-5">
      <span className="absolute right-0 top-0 flex h-14 w-14 items-center justify-center rounded-bl-2xl bg-[#eef4ff] text-lg text-marque-600">{icone}</span>
      <div className="pr-14 text-xs font-bold uppercase tracking-wider text-slate-600">{titre}</div>
      <div className="mt-6 text-[2rem] font-extrabold leading-none tracking-tight text-nuit tabular-nums">{valeur}</div>
      <div className="mt-2 text-xs text-slate-500">{detail}</div>
    </div>
  );
}

/** Lundi 0 h (UTC) de la semaine contenant cet instant. */
function lundi(t: number): number {
  const d = new Date(t);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.getTime();
}

/** Instant présent (fonction à part : le calcul de l'écran reste prévisible). */
function instant(): number {
  return Date.now();
}
