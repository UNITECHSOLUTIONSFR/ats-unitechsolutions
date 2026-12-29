import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rappelsOuverts } from "@/lib/rappels/lecture";
import { etatRappel, jourParis } from "@/lib/rappels/regles";
import { bientotLibres, derniersContacts, disposAnciennes, dossiersIncomplets, doublonsProbables, envoisEnAttente, missionsSansEnvoi, type FicheCourte } from "@/lib/suivi/lecture";
import { HORIZONS_DISPO, horizonDispo, joursDepuis, libelleJours, limiteMois, LIGNES_PAR_PAGE, manquesDossier, MOTIFS_DOUBLON, pageDepuis } from "@/lib/suivi/regles";
import { formaterTelephone } from "@/lib/metier/telephone";
import { BoutonDispo, BoutonRappelFait } from "./boutons";

/** Onglets de l'écran « Suivi » (29/12/2026) : chacun lit sa propre liste, sans IA. */
export type Params = { onglet?: string; page?: string; vue?: string; jours?: string; mois?: string; pour?: string };
type Lien = (c: Params) => string;
const date = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");

export async function Rappels({ supabase, moi, tous, nom, lien }: { supabase: SupabaseClient; moi: string; tous: boolean; nom: Map<string, string>; lien: Lien }) {
  const rappels = await rappelsOuverts(supabase, tous ? null : moi);
  const aujourdhui = jourParis();
  const couleur = { en_retard: "pastille pastille-rouge", aujourdhui: "pastille pastille-orange", a_venir: "pastille" } as const;
  const texte = { en_retard: "En retard", aujourdhui: "Aujourd'hui", a_venir: "À venir" } as const;
  return (
    <section className="space-y-3">
      <Filtres choix={[["", "Mes rappels"], ["tous", "Toute l'équipe"]]} actif={tous ? "tous" : ""} lien={(v) => lien({ pour: v })} />
      <Liste vide="Aucun rappel à faire. On ajoute un rappel depuis la fiche d'un consultant (bloc « Suivi »)." n={rappels.length}>
        {rappels.map((r) => { const e = etatRappel(r.le, aujourdhui); return (
          <li key={r.id} className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <span className={couleur[e]}>{texte[e]}</span>
            <span className="tabular-nums text-slate-500">{date(r.le)}</span>
            <Link href={`/consultants/${r.consultant_id}`} className="font-semibold text-nuit hover:text-marque-700">{r.consultant?.prenom} {r.consultant?.nom}</Link>
            <span className="min-w-0 flex-1 truncate text-slate-600">{r.motif || "Rappeler"}</span>
            {tous && <span className="text-xs text-slate-500">pour {nom.get(r.pour) ?? "—"}</span>}
            <BoutonRappelFait id={r.id} consultantId={r.consultant_id} />
          </li>
        ); })}
      </Liste>
    </section>
  );
}

export async function Dispos({ supabase, p, lien }: { supabase: SupabaseClient; p: Params; lien: Lien }) {
  const { page, debut } = pageDepuis(p.page);
  const anciennes = p.vue === "anciennes";
  const jours = horizonDispo(p.jours);
  const { lignes, total } = anciennes ? await disposAnciennes(supabase, debut) : await bientotLibres(supabase, jourParis(), jourParis(jours), debut);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Filtres choix={[["", "Se libèrent bientôt"], ["anciennes", "À vérifier (plus de 3 mois)"]]} actif={anciennes ? "anciennes" : ""} lien={(v) => lien({ vue: v, page: "" })} />
        {!anciennes && <Filtres choix={HORIZONS_DISPO.map((j) => [String(j), `sous ${j} jours`] as [string, string])} actif={String(jours)} lien={(v) => lien({ jours: v, page: "" })} />}
      </div>
      <p className="text-sm text-slate-500">{total.toLocaleString("fr-FR")} consultant{total > 1 ? "s" : ""}{anciennes ? " dont la disponibilité n'a pas été mise à jour depuis plus de 3 mois (ou jamais)." : ` disponibles ou en fin de mission d'ici ${jours} jours.`} « Dispo confirmée » remet la date de mise à jour à aujourd&apos;hui.</p>
      <Liste vide="Personne dans cette liste." n={lignes.length}>
        {lignes.map((c) => <LigneFiche key={c.id} c={c} droite={<BoutonDispo consultantId={c.id} />}
          detail={`${c.disponibilite || "Disponibilité non renseignée"}${c.disponible_le ? ` · le ${date(c.disponible_le)}` : ""}${c.mission_fin ? ` · fin de mission ${date(c.mission_fin)}` : ""} · mise à jour ${c.disponibilite_maj_le ? date(c.disponibilite_maj_le) : "jamais"}`} />)}
      </Liste>
      <Pages page={page} total={total} lien={(n) => lien({ page: String(n) })} />
    </section>
  );
}

export async function Contacts({ supabase, p, lien }: { supabase: SupabaseClient; p: Params; lien: Lien }) {
  const { page, debut } = pageDepuis(p.page);
  const jamais = p.vue === "jamais";
  const { mois, avant } = limiteMois(p.mois);
  const { lignes, total } = await derniersContacts(supabase, debut, { avant, jamais });
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Filtres choix={[["", "Déjà contactés"], ["jamais", "Jamais contactés"]]} actif={jamais ? "jamais" : ""} lien={(v) => lien({ vue: v, page: "" })} />
        {!jamais && (
          <form action="/suivi" className="flex items-center gap-2 text-sm">
            <input type="hidden" name="onglet" value="contacts" />
            <span className="text-slate-500">Pas contactés depuis</span>
            <input name="mois" type="number" min={1} defaultValue={mois ?? ""} placeholder="—" className="champ w-20 py-1.5" />
            <span className="text-slate-500">mois</span>
            <button className="bouton-secondaire py-1.5">Filtrer</button>
          </form>
        )}
      </div>
      <p className="text-sm text-slate-500">{total.toLocaleString("fr-FR")} consultant{total > 1 ? "s" : ""}{jamais ? " sans aucun contact noté." : mois ? ` pas contactés depuis ${mois} mois ou plus, du plus ancien contact au plus récent.` : ", du plus ancien contact au plus récent."} Un contact = une note sur la fiche, un email reçu ou un changement de suivi sur une mission.</p>
      <Liste vide="Personne dans cette liste." n={lignes.length}>
        {lignes.map((c) => <LigneFiche key={c.id} c={c} detail={`Dernier contact : ${c.dernier_contact_le ? `${date(c.dernier_contact_le)} (${libelleJours(joursDepuis(c.dernier_contact_le)).replace("depuis ", "il y a ")})` : "jamais"}`} />)}
      </Liste>
      <Pages page={page} total={total} lien={(n) => lien({ page: String(n) })} />
    </section>
  );
}

export async function Envois({ supabase }: { supabase: SupabaseClient }) {
  const envois = await envoisEnAttente(supabase);
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-500">Profils « envoyé au client » sans réponse (ni retenu, ni refusé), sur les missions encore actives : les plus anciens envois d&apos;abord, pour relancer le client.</p>
      <Liste vide="Aucun profil en attente de réponse du client." n={envois.length}>
        {envois.map((e) => (
          <li key={e.proposition_id} className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <span className="pastille pastille-orange">Envoyé {libelleJours(joursDepuis(e.envoye_le))}</span>
            <Link href={`/consultants/${e.consultant_id}`} className="font-semibold text-nuit hover:text-marque-700">{e.prenom} {e.nom}</Link>
            <span className="text-slate-400">→</span>
            <Link href={`/missions/${e.mission_id}`} className="min-w-0 flex-1 truncate text-slate-600 hover:text-marque-700">{e.intitule}{e.client ? ` · ${e.client}` : ""}</Link>
            <span className="text-xs text-slate-400">le {date(e.envoye_le)}</span>
          </li>
        ))}
      </Liste>
    </section>
  );
}

export async function Missions({ supabase, nom, moi }: { supabase: SupabaseClient; nom: Map<string, string>; moi: string }) {
  const missions = await missionsSansEnvoi(supabase);
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-500">Missions ouvertes sans aucun profil envoyé au client, de la plus ancienne à la plus récente.</p>
      <Liste vide="Toutes les missions ouvertes ont au moins un profil envoyé." n={missions.length}>
        {missions.map((m) => (
          <li key={m.id} className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <span className="pastille">Ouverte {libelleJours(joursDepuis(m.created_at))}</span>
            <Link href={`/missions/${m.id}`} className="min-w-0 flex-1 truncate font-semibold text-nuit hover:text-marque-700">{m.intitule}{m.client ? <span className="font-normal text-slate-500"> · {m.client}</span> : null}</Link>
            <span className="text-xs text-slate-500">{Number(m.proposes)} profil{Number(m.proposes) > 1 ? "s" : ""} suivi{Number(m.proposes) > 1 ? "s" : ""}</span>
            <span className={`text-xs ${m.responsable_id === moi ? "font-semibold text-marque-700" : "text-slate-500"}`}>{m.responsable_id ? nom.get(m.responsable_id) ?? "—" : "À répartir"}</span>
            {m.trello_colonne && <span className="text-xs text-slate-400">{m.trello_colonne}</span>}
          </li>
        ))}
      </Liste>
    </section>
  );
}

export async function Incomplets({ supabase, p, lien }: { supabase: SupabaseClient; p: Params; lien: Lien }) {
  const { page, debut } = pageDepuis(p.page);
  const { lignes, total } = await dossiersIncomplets(supabase, debut);
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-500">{total.toLocaleString("fr-FR")} dossier{total > 1 ? "s" : ""} incomplet{total > 1 ? "s" : ""} (hors « Ne pas contacter »). Dossier complet = CV + coordonnées + disponibilité + TJM. Les fiches modifiées le plus récemment d&apos;abord.</p>
      <Liste vide="Tous les dossiers sont complets." n={lignes.length}>
        {lignes.map((d) => (
          <li key={d.id} className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <Link href={`/consultants/${d.id}`} className="min-w-0 flex-1 truncate font-semibold text-nuit hover:text-marque-700">{d.prenom === "—" ? "" : d.prenom} {d.nom || "Sans nom"}</Link>
            <span className="flex flex-wrap gap-1">{manquesDossier(d).map((m) => <span key={m} className="pastille pastille-rouge">Sans {m}</span>)}</span>
          </li>
        ))}
      </Liste>
      <Pages page={page} total={total} lien={(n) => lien({ page: String(n) })} />
    </section>
  );
}

export async function Doublons({ supabase, estAdmin }: { supabase: SupabaseClient; estAdmin: boolean }) {
  const groupes = await doublonsProbables(supabase);
  return (
    <section className="space-y-3">
      <p className="text-sm text-slate-500">{groupes.length} groupe{groupes.length > 1 ? "s" : ""} de fiches qui se ressemblent dans toute la base : même prénom et nom, même email ou même téléphone. Recalculé à chaque ouverture.{estAdmin ? " « Comparer » ouvre les deux fiches côte à côte pour les fusionner." : " La fusion est réservée aux administrateurs."}</p>
      <Liste vide="Aucun doublon probable." n={groupes.length}>
        {groupes.map((g) => (
          <li key={`${g.motif}:${g.valeur}`} className="carte space-y-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><span className="pastille pastille-orange">{MOTIFS_DOUBLON[g.motif] ?? g.motif}</span><span className="font-mono text-xs text-slate-500">{g.motif === "telephone" ? formaterTelephone(g.valeur) || g.valeur : g.valeur}</span></div>
            <ul className="space-y-1">
              {g.fiches.map((f, i) => (
                <li key={f.id} className="flex flex-wrap items-center gap-2">
                  <Link href={`/consultants/${f.id}`} className="font-semibold text-nuit hover:text-marque-700">{f.prenom} {f.nom}</Link>
                  <span className="text-xs text-slate-500">{f.email || "sans email"} · {formaterTelephone(f.telephone_e164) || "sans téléphone"} · créée le {date(f.created_at)}</span>
                  {estAdmin && i > 0 && <Link href={`/alertes/fusion?a=${g.fiches[0].id}&b=${f.id}`} className="bouton-primaire py-1 text-xs">Comparer</Link>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </Liste>
    </section>
  );
}

function Filtres({ choix, actif, lien }: { choix: [string, string][]; actif: string; lien: (v: string) => string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {choix.map(([v, libelle]) => <Link key={v || "defaut"} href={lien(v)} className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${actif === v ? "bg-marque-600 text-white ring-marque-600" : "bg-white text-slate-600 ring-slate-200 hover:text-nuit"}`}>{libelle}</Link>)}
    </div>
  );
}

function Liste({ n, vide, children }: { n: number; vide: string; children: React.ReactNode }) {
  return n ? <ul className="space-y-2">{children}</ul> : <p className="carte px-4 py-6 text-center text-sm text-slate-500">{vide}</p>;
}

function LigneFiche({ c, detail, droite }: { c: FicheCourte; detail: string; droite?: React.ReactNode }) {
  return (
    <li className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <Link href={`/consultants/${c.id}`} className="font-semibold text-nuit hover:text-marque-700">{c.prenom === "—" ? "" : c.prenom} {c.nom}</Link>
        {c.intitule_poste && <span className="text-slate-500"> · {c.intitule_poste}</span>}
        <div className="truncate text-xs text-slate-500">{detail}</div>
      </div>
      {droite}
    </li>
  );
}

function Pages({ page, total, lien }: { page: number; total: number; lien: (n: number) => string }) {
  const dernieres = Math.max(1, Math.ceil(total / LIGNES_PAR_PAGE));
  if (dernieres <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 text-sm">
      {page > 1 ? <Link href={lien(page - 1)} className="bouton-secondaire py-1.5">← Précédente</Link> : <span />}
      <span className="text-slate-500">Page {page} / {dernieres}</span>
      {page < dernieres ? <Link href={lien(page + 1)} className="bouton-secondaire py-1.5">Suivante →</Link> : <span />}
    </div>
  );
}
