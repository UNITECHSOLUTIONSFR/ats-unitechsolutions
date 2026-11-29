import { exigerAdmin } from "@/lib/acces-admin";
import { changerCampagne, supprimerModele } from "@/lib/relance/actions";
import { envoiActif } from "@/lib/relance/modele";
import Link from "next/link";
import Redaction from "./redaction";
import FormulaireModele from "./modele";
import { BoutonBientot } from "../bientot";

const LIBELLES: Record<string, string> = { preparee: "Préparé", en_cours: "Envoi en cours", terminee: "Envoyé", annulee: "Annulé" };
const STATUTS = ["a_envoyer", "envoye", "erreur", "repondu", "a_verifier", "desinscrit"];

/** Module Email : choisir des consultants, rédiger (ou partir d'un modèle), préparer puis lancer l'envoi et suivre les réponses. */
export default async function PageEmails({ searchParams }: { searchParams: Promise<{ onglet?: string; modele?: string; id?: string }> }) {
  const { supabase } = await exigerAdmin();
  const { onglet = "envois", modele, id } = await searchParams;
  const [{ data: modeles }, { data: campagnes }] = await Promise.all([
    supabase.from("modeles_email").select("id, nom, objet, corps, type").order("nom"),
    supabase.from("campagnes_relance").select("id, objet, type, statut, nb_destinataires, created_at").order("created_at", { ascending: false }).limit(20),
  ]);
  const stats = new Map<string, Record<string, number>>();
  if (onglet === "envois") await Promise.all((campagnes ?? []).map(async (c) => {
    const n = await Promise.all(STATUTS.map((st) => supabase.from("envois_relance").select("id", { count: "exact", head: true }).eq("campagne_id", c.id).eq("statut", st)));
    stats.set(c.id, Object.fromEntries(STATUTS.map((st, i) => [st, n[i].count ?? 0])));
  }));
  const actif = envoiActif();
  const ONGLETS = [["envois", "Envois", campagnes?.length ?? 0], ["rediger", "Rédiger", null], ["modeles", "Modèles", modeles?.length ?? 0], ["modele", id ? "Modifier le modèle" : "Créer un modèle", null]] as const;

  return (
    <div className="space-y-5">
      {/* En-tête (maquette du 29/11/2026) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eef4ff] text-xl text-marque-600 ring-1 ring-[#dbe7ff]">✉</span>
          <div>
            <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.03em] text-nuit">Emails &amp; campagnes</h1>
            <p className="text-sm text-slate-500">Relances de disponibilité et emails aux consultants de la base.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/emails?onglet=modele" className="bouton-secondaire px-4 py-2">▤ Nouveau modèle</Link>
          <Link href="/emails?onglet=rediger" className="bouton-primaire px-5 py-2.5">✉ Rédiger un email</Link>
        </div>
      </div>

      <nav className="carte flex flex-wrap items-center gap-1 overflow-x-auto p-1.5">
        {ONGLETS.map(([o, libelle, n]) => (
          <Link key={o} href={`/emails?onglet=${o}`} className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-[15px] font-semibold transition ${o === onglet ? "bg-[#eef4ff] text-marque-700" : "text-slate-600 hover:text-nuit"}`}>
            {libelle}
            {n !== null && <span className={`rounded-md px-1.5 py-0.5 font-mono text-xs ${o === onglet ? "bg-marque-600 text-white" : "bg-slate-100 text-slate-500"}`}>{n}</span>}
          </Link>
        ))}
        <BoutonBientot className="rounded-lg px-4 py-2 text-[15px] font-semibold text-slate-500">Journal des délivrabilités</BoutonBientot>
        <span className="ml-auto hidden items-center gap-2 px-3 font-mono text-xs text-slate-400 lg:flex" title="Fonction prévue, pas encore active">● Quota restant : — <span className="rounded bg-slate-100 px-1 font-sans text-[10px] font-semibold">Bientôt</span></span>
      </nav>

      {!actif && (onglet === "envois" || onglet === "rediger") && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#f5f8ff] px-5 py-4 ring-1 ring-[#dbe7ff]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-marque-600 ring-1 ring-[#dbe7ff]">✉</span>
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-semibold text-nuit">Messagerie Exchange : envoi pas encore branché</div>
            <div className="text-slate-600">Vous pouvez tout préparer (destinataires, message, aperçu), mais aucun email ne peut partir pour l&apos;instant.</div>
          </div>
          <BoutonBientot className="bouton-secondaire">Tester le connecteur</BoutonBientot>
        </div>
      )}

      {onglet === "rediger" && <Redaction modeles={modeles ?? []} modeleInitial={modele} />}
      {onglet === "modele" && <FormulaireModele key={id ?? "nouveau"} modele={(modeles ?? []).find((m) => m.id === id)} />}

      {onglet === "modeles" && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(modeles ?? []).map((m) => (
            <article key={m.id} className="carte flex flex-col p-5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className={m.type === "libre" ? "pastille pastille-info" : "pastille pastille-vert"}>{m.type === "libre" ? "Email libre" : "Relance disponibilité"}</span>
                <span className="font-mono text-[11px] text-slate-400" title="Fonction prévue, pas encore active">Taux de réponse : —</span>
              </div>
              <h3 className="mt-3 text-lg font-bold text-nuit">{m.nom}</h3>
              <div className="mt-1 font-medium text-slate-600">{m.objet}</div>
              <p className="mt-2 line-clamp-4 flex-1 whitespace-pre-line text-slate-500">{m.corps}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#eef2ff] pt-3">
                <Link href={`/emails?onglet=rediger&modele=${m.id}`} className="bouton-primaire py-1.5 text-xs">Utiliser</Link>
                <Link href={`/emails?onglet=modele&id=${m.id}`} className="bouton-secondaire text-xs">Modifier</Link>
                <form action={supprimerModele} className="ml-auto"><input type="hidden" name="id" value={m.id} /><button className="text-xs text-slate-400 hover:text-red-700">Supprimer</button></form>
              </div>
            </article>
          ))}
          <Link href="/emails?onglet=modele" className="carte flex min-h-40 flex-col items-center justify-center gap-1 border-2 border-dashed border-slate-200 p-5 text-sm text-slate-500 transition hover:border-marque-300 hover:text-marque-700">
            <span className="text-2xl">+</span>Créer un modèle
          </Link>
        </section>
      )}

      {onglet === "envois" && (
      <section className="space-y-3">
        {(campagnes ?? []).map((c) => {
          const s = stats.get(c.id) ?? {};
          const partis = (s.envoye ?? 0) + (s.repondu ?? 0) + (s.a_verifier ?? 0) + (s.desinscrit ?? 0);
          return (
            <div key={c.id} className="carte space-y-5 p-6 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-2">
                    <span className="pastille pastille-info">{LIBELLES[c.statut]}</span>
                    <span className={c.type === "libre" ? "pastille" : "pastille pastille-vert"}>{c.type === "libre" ? "Email libre" : "Relance disponibilité"}</span>
                  </div>
                  <div className="mt-2 text-xl font-bold leading-snug text-nuit">{c.objet}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-4 text-slate-500">
                    <span>🗓 Préparé le {new Date(c.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</span>
                    <span>👥 <b className="text-nuit">{c.nb_destinataires.toLocaleString("fr-FR")}</b> destinataire(s)</span>
                  </div>
                </div>
                {(c.statut === "preparee" || c.statut === "en_cours") && (
                  <form action={changerCampagne} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <button name="action" value="annuler" className="bouton-secondaire">⊗ Annuler</button>
                    {c.statut === "preparee" && (
                      <button name="action" value="lancer" disabled={!actif} title={actif ? undefined : "Envoi pas encore branché (Exchange)"} className="bouton-primaire">➤ Lancer l&apos;envoi</button>
                    )}
                  </form>
                )}
              </div>
              <div className="rounded-xl bg-[#f5f8ff] p-4 ring-1 ring-[#e8edf7]">
                <div className="flex items-center justify-between text-sm"><span className="font-semibold text-nuit">Progression de l&apos;envoi</span><span className="font-mono text-marque-600">{c.nb_destinataires ? Math.round((partis / c.nb_destinataires) * 100) : 0} %</span></div>
                <div className="mt-2 h-2 rounded-full bg-white"><div className="h-full rounded-full bg-marque-600" style={{ width: `${c.nb_destinataires ? Math.max(2, (partis / c.nb_destinataires) * 100) : 0}%` }} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
                <Chiffre libelle="Envoyés" valeur={partis} sur={c.nb_destinataires} icone="✉" />
                <Chiffre libelle={c.type === "libre" ? "Réponses" : "Réponses appliquées"} valeur={s.repondu ?? 0} icone="✓" />
                {c.type !== "libre" && <Chiffre libelle="À vérifier" valeur={s.a_verifier ?? 0} icone="?" />}
                <Chiffre libelle="Désinscrits" valeur={s.desinscrit ?? 0} icone="⊘" />
                <Chiffre libelle="Erreurs" valeur={s.erreur ?? 0} icone="!" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5f8ff] p-4 ring-1 ring-[#e8edf7]">
                <div className="text-sm"><div className="font-semibold text-nuit">Contenu personnalisé</div><div className="text-slate-500">Variable : <code className="rounded bg-white px-1 font-mono text-marque-700">{"{prenom}"}</code> remplacée pour chaque consultant</div></div>
                <BoutonBientot className="bouton-secondaire">Envoyer un test à moi-même</BoutonBientot>
              </div>
            </div>
          );
        })}
        {!campagnes?.length && (
          <div className="carte p-10 text-center text-sm text-slate-500">
            <p className="font-medium text-nuit">Aucun envoi pour l&apos;instant.</p>
            <p className="mt-1">Commencez par <Link href="/emails?onglet=rediger" className="lien">rédiger un email</Link>, à la main ou à partir d&apos;un <Link href="/emails?onglet=modeles" className="lien">modèle</Link>.</p>
          </div>
        )}
      </section>
      )}
    </div>
  );
}

function Chiffre({ libelle, valeur, sur, icone }: { libelle: string; valeur: number; sur?: number; icone: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">{libelle}<span className="text-marque-600">{icone}</span></div>
      <div className="mt-1 text-3xl font-bold tabular-nums text-nuit">{valeur.toLocaleString("fr-FR")}{sur !== undefined && <span className="font-mono text-sm font-medium text-slate-400"> / {sur.toLocaleString("fr-FR")}</span>}</div>
    </div>
  );
}
