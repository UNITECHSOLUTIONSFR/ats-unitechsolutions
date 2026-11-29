"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ChampFiche } from "@/lib/import/excel";
import { valeurEcran, VIDE, type FiltreRapide, type Filtres, type Tri } from "@/lib/tableau/modele";
import { pastilleStatut } from "@/lib/consultants/statuts";
import type { CriteresTableau, LigneAffichee, PageTableau } from "@/lib/tableau/page";
import { modifierCellules } from "@/lib/tableau/actions";
import { classePastille } from "@/lib/statuts";
import PanneauFiche, { apercuDepuisLigne, prechargerFiche } from "./panneau-fiche";
import { TexteSurligne } from "./texte-surligne";
import { BoutonWhatsApp } from "../whatsapp";
import { Onglets } from "./onglets";
import { IconeCopier, IconeCrayon, IconeExport, IconeFiche, IconeFiltre, IconeImport, IconePlus, IconeRecherche } from "../icones";

const PAR_PAGE = 50;

/** Largeur de chaque colonne selon ce qu'elle contient : compacte pour un trigramme, large pour des notes. Texte trop long = coupé, visible au survol. */
const LARGEURS: Partial<Record<ChampFiche, string>> = {
  trigramme: "w-20 min-w-20 max-w-20", prenom: "min-w-32 max-w-40", nom: "min-w-32 max-w-44", nom_complet: "min-w-44 max-w-56",
  telephone: "min-w-36 max-w-36", email: "min-w-52 max-w-64", email_2: "min-w-44 max-w-56", statut: "min-w-28 max-w-36",
  disponibilite: "min-w-32 max-w-40", date_maj: "min-w-28 max-w-28", intitule_poste: "min-w-48 max-w-64", localisation: "min-w-32 max-w-44",
  experience: "min-w-24 max-w-32", tjm_salaire: "min-w-28 max-w-36", linkedin: "min-w-36 max-w-44", cv_lien: "min-w-32 max-w-40",
  notes: "min-w-64 max-w-80", commentaire_email: "min-w-48 max-w-64",
};
const largeur = (champ?: ChampFiche) => (champ && LARGEURS[champ]) || "min-w-32 max-w-56";

interface Props {
  /** Vues : toute la base, arrivées du jour. */
  vues: { cle: string; nom: string }[];
  criteresInitiaux: CriteresTableau;
  /** Première page, préparée par le serveur (affichée tout de suite). */
  premiere: PageTableau;
  ongletId: string;
  entetes: string[];
  champs: Record<string, ChampFiche>;
  estAdmin: boolean;
  /** Chiffres du bas de l'écran (calculés par la base ; null = inconnu, affiché « — »). */
  chiffres?: ChiffresConsultants;
}

export interface ChiffresConsultants {
  dispo30: number | null; dispo_maintenant: number | null; tjm_moyen: number | null; tjm_nombre: number | null; missions: number | null; collective: number | null;
  dossiers_complets?: number | null; dossiers_total?: number | null;
}

/** Demande une page à la base (les demandes dépassées sont abandonnées). */
async function lirePage(criteres: CriteresTableau, signal: AbortSignal): Promise<PageTableau> {
  const r = await fetch("/api/consultants/page", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(criteres), signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<PageTableau>;
}

export default function TableauExcel({ vues, criteresInitiaux, premiere, ongletId, entetes, champs, estAdmin, chiffres }: Props) {
  const [donnees, setDonnees] = useState<PageTableau>(premiere);
  const [chargement, setChargement] = useState(false);
  const [erreurLecture, setErreurLecture] = useState(false);
  const [vueActive, setVueActive] = useState(criteresInitiaux.vue);
  const [filtres, setFiltres] = useState<Filtres>({});
  const [recherche, setRecherche] = useState("");
  const [tri, setTri] = useState<Tri | null>(criteresInitiaux.tri);
  const [page, setPage] = useState(0);
  // Lignes cochées, gardées avec leur contenu (copie des emails, fusion) même en changeant de page.
  const [selection, setSelection] = useState<Map<string, LigneAffichee>>(new Map());
  const [filtreOuvert, setFiltreOuvert] = useState<{ colonne: string; x: number; y: number; valeurs: { valeur: string; nombre: number }[] | null } | null>(null);
  const [edition, setEdition] = useState<{ id: string; colonne: string } | null>(null);
  const [masse, setMasse] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const [ficheOuverte, setFicheOuverte] = useState<string | null>(null);
  const fermerFiche = useCallback(() => setFicheOuverte(null), []);
  const [rapides, setRapides] = useState<FiltreRapide[]>(criteresInitiaux.rapides);
  // Liste de contacts : la recherche porte uniquement sur les colonnes (la recherche dans les CV est dans l'écran Recherche).
  const avecCV = false;

  // Prénom et nom réunis dans une seule colonne « Consultant » (décision 1B du 29/11/2026) ; chacun reste filtrable et modifiable à part.
  const colPrenom = entetes.find((e) => champs[e] === "prenom");
  const colNom = entetes.find((e) => champs[e] === "nom");
  const colLieu = entetes.find((e) => champs[e] === "localisation");
  const fusion = !!colPrenom && !!colNom;
  const colonnes = fusion ? entetes.filter((e) => e !== colNom) : entetes;

  const affiche = useCallback((c: string, v: string | undefined) => valeurEcran(champs[c], v), [champs]);
  // La saisie reste fluide : la base n'est interrogée qu'une fois la frappe terminée (un quart de seconde).
  const [rechercheEnvoyee, setRechercheEnvoyee] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setRechercheEnvoyee(recherche), 250);
    return () => clearTimeout(t);
  }, [recherche]);
  const criteres = useMemo<CriteresTableau>(() => ({ filtres, recherche: rechercheEnvoyee, tri, rapides, vue: vueActive, avecCV, page }),
    [filtres, rechercheEnvoyee, tri, rapides, vueActive, avecCV, page]);
  // Nouvelle recherche ou nouveaux filtres : les lignes cochées auparavant (plus visibles) sont décochées.
  const cleSelection = JSON.stringify([filtres, rechercheEnvoyee, rapides, vueActive]);
  const [derniereCle, setDerniereCle] = useState(cleSelection);
  if (derniereCle !== cleSelection) { setDerniereCle(cleSelection); setSelection(new Map()); }
  // Nouvelle page demandée à chaque changement de critère (la première vient du serveur).
  const premierPassage = useRef(true);
  useEffect(() => {
    if (premierPassage.current) { premierPassage.current = false; return; }
    const arret = new AbortController();
    setChargement(true);
    lirePage(criteres, arret.signal)
      .then((d) => { setDonnees(d); setErreurLecture(false); setChargement(false); })
      .catch((e) => { if ((e as Error).name !== "AbortError") { setErreurLecture(true); setChargement(false); } });
    return () => arret.abort();
  }, [criteres]);
  // Suivi de l'activité : la recherche est notée une fois la saisie terminée (2 secondes sans frappe).
  useEffect(() => {
    const q = rechercheEnvoyee.trim();
    if (q.length < 3) return;
    const t = setTimeout(() => {
      fetch("/api/activite/recherche", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texte: q }) }).catch(() => undefined);
    }, 1750);
    return () => clearTimeout(t);
  }, [rechercheEnvoyee]);

  const affichees = donnees.lignes;
  const total = donnees.total;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const pageCourante = Math.min(page, pages - 1);
  const nbFiltres = Object.keys(filtres).length + (recherche ? 1 : 0) + rapides.length;
  const nbParVue: Record<string, number> = { email_jour: donnees.compteurs.email_jour, sharepoint_jour: donnees.compteurs.sharepoint_jour };

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(t);
  }, [message]);

  // Ouverture du filtre d'une colonne : ses valeurs (avec leur nombre) sont demandées à la base, selon les autres critères.
  function ouvrirFiltre(colonne: string, x: number, y: number) {
    setFiltreOuvert({ colonne, x, y, valeurs: null });
    fetch("/api/consultants/valeurs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ criteres, colonne }) })
      .then((r) => (r.ok ? r.json() : []))
      .then((valeurs: { valeur: string; nombre: number }[]) => setFiltreOuvert((f) => (f?.colonne === colonne ? { ...f, valeurs } : f)))
      .catch(() => setFiltreOuvert((f) => (f?.colonne === colonne ? { ...f, valeurs: [] } : f)));
  }

  function enregistrer(ids: string[], colonne: string, valeur: string) {
    const avant = donnees;
    const cibles = new Set(ids);
    const maj = (l: LigneAffichee): LigneAffichee => {
      if (!cibles.has(l.id)) return l;
      const valeurs = { ...l.valeurs };
      if (valeur.trim()) valeurs[colonne] = valeur.trim();
      else delete valeurs[colonne];
      return { ...l, valeurs };
    };
    // Affichage mis à jour tout de suite ; la base suit (projection mise à jour juste après l'enregistrement).
    setDonnees((d) => ({ ...d, lignes: d.lignes.map(maj) }));
    setSelection((s) => new Map([...s].map(([id, l]) => [id, maj(l)])));
    demarrer(async () => {
      const r = await modifierCellules(ids, colonne, valeur);
      setMessage({ ok: r.ok, texte: r.message });
      if (!r.ok && !r.lignes && !/^Tableau modifié/.test(r.message)) setDonnees(avant);
    });
  }

  const toutesCochees = affichees.length > 0 && affichees.every((l) => selection.has(l.id));
  function basculerPage() {
    setSelection((s) => {
      const n = new Map(s);
      affichees.forEach((l) => (toutesCochees ? n.delete(l.id) : n.set(l.id, l)));
      return n;
    });
  }
  function basculer(l: LigneAffichee) {
    setSelection((s) => {
      const n = new Map(s);
      if (n.has(l.id)) n.delete(l.id);
      else n.set(l.id, l);
      return n;
    });
  }

  const colEmail = entetes.find((e) => champs[e] === "email");
  const colTel = entetes.find((e) => champs[e] === "telephone");
  const lignesSelection = [...selection.values()];
  async function copier(colonne: string, libelle: string) {
    const valeurs = [...new Set(lignesSelection.map((l) => affiche(colonne, l.valeurs[colonne])).filter(Boolean))];
    try {
      await navigator.clipboard.writeText(valeurs.join("; "));
      setMessage({ ok: true, texte: `${valeurs.length} ${libelle} copié(e)s : collez-les dans Outlook ou ailleurs.` });
    } catch {
      setMessage({ ok: false, texte: "Copie impossible dans ce navigateur." });
    }
  }
  const reinitialiser = () => { setFiltres({}); setRecherche(""); setRechercheEnvoyee(""); setRapides([]); setTri(criteresInitiaux.tri); setVueActive(""); setPage(0); window.history.replaceState(null, "", "/consultants"); };

  return (
    <div className="flex h-full flex-col gap-4">
      {ficheOuverte && (
        <PanneauFiche id={ficheOuverte} onFermer={fermerFiche}
          apercu={(() => { const l = [...affichees, ...lignesSelection].find((x) => x.consultant_id === ficheOuverte); return l ? apercuDepuisLigne(ficheOuverte, l.valeurs, champs) : undefined; })()} />
      )}
      {/* En-tête (maquette du 29/11/2026) : titre et nombre de profils à gauche, onglets à droite. */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[2rem] font-bold leading-tight tracking-[-0.03em] text-nuit">Consultants</h1>
            <span className="rounded-lg bg-[#eef4ff] px-2.5 py-1 font-mono text-xs text-marque-700">{donnees.compteurs.tout.toLocaleString("fr-FR")} profils répertoriés</span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Double-cliquez sur une cellule pour modifier la donnée en direct.
            {chargement && <span className="ml-2 inline-flex items-center gap-1 text-marque-600"><span className="h-3 w-3 animate-spin rounded-full border-2 border-marque-200 border-t-marque-600" />mise à jour…</span>}
          </p>
        </div>
        <Onglets actif={rapides.length === 1 && rapides[0] === "disponibles" && !vueActive ? "dispo" : "tableau"} total={donnees.compteurs.tout} nombre={chiffres?.collective} dispo={chiffres?.dispo_maintenant} />
      </div>

      {/* Recherche, filtres et actions ; filtres rapides en pastilles. */}
      <div className="carte space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 sm:min-w-[18rem]">
            <IconeRecherche className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={recherche} onChange={(e) => { setRecherche(e.target.value); setPage(0); }}
              placeholder="Rechercher par nom, trigramme, compétence, ville, téléphone…" className="champ w-full bg-slate-50 py-2.5 pl-10 pr-28" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">
              {nbFiltres > 0 || vueActive ? "Filtré" : "Tous"} : {total.toLocaleString("fr-FR")}
            </span>
          </label>
          <PanneauFiltres
            vues={vues.map((o) => ({ cle: o.cle, nom: o.nom, nombre: o.cle ? nbParVue[o.cle] ?? 0 : null }))}
            vueActive={vueActive}
            onVue={(cle) => { setVueActive(cle); setPage(0); setSelection(new Map()); window.history.replaceState(null, "", cle ? `/consultants?vue=${cle}` : "/consultants"); }}
            rapides={rapides} onRapides={(r) => { setRapides(r); setPage(0); }} desactive={false}
            />
          <MenuActions ongletId={ongletId} criteres={criteres} nombre={total} estAdmin={estAdmin} />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 text-[13px]">
          <span className="shrink-0 font-semibold text-slate-500">Filtres rapides :</span>
          {PUCES.map(([f, libelle, couleur]) => {
            const on = rapides.includes(f);
            return (
              <button key={f} type="button" onClick={() => { setRapides(on ? rapides.filter((x) => x !== f) : [...rapides, f]); setPage(0); }}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 font-medium ring-1 transition ${on ? couleur : "bg-slate-50 text-slate-600 ring-slate-100 hover:text-nuit hover:ring-slate-200"}`}>
                {on && "✓ "}{libelle}
              </button>
            );
          })}
        </div>
        {(vueActive || Object.keys(filtres).length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {vueActive && <Pastille texte={vues.find((o) => o.cle === vueActive)?.nom ?? ""} onRetirer={() => { setVueActive(""); setPage(0); window.history.replaceState(null, "", "/consultants"); }} />}
            {Object.keys(filtres).length > 0 && <Pastille texte={`${Object.keys(filtres).length} filtre(s) de colonne`} onRetirer={() => { setFiltres({}); setPage(0); }} />}
            <button className="lien text-sm" onClick={reinitialiser}>Tout effacer</button>
          </div>
        )}
      </div>

      {erreurLecture && <p className="text-sm text-red-700">La base n&apos;a pas répondu : modifiez un critère ou rechargez la page.</p>}

      {selection.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-marque-50 px-4 py-2.5 text-sm ring-1 ring-marque-200">
          <b className="text-marque-800">{selection.size} ligne(s) sélectionnée(s)</b>
          <button className="bouton-secondaire" onClick={() => setMasse(true)}><IconeCrayon className="h-4 w-4" />Modifier une colonne</button>
          {colEmail && <button className="bouton-secondaire" onClick={() => copier(colEmail, "email")}><IconeCopier className="h-4 w-4" />Copier les emails</button>}
          {colTel && <button className="bouton-secondaire" onClick={() => copier(colTel, "téléphone")}><IconeCopier className="h-4 w-4" />Copier les téléphones</button>}
          {estAdmin && <FormulaireExport ongletId={ongletId} ids={[...selection.keys()]} libelle="Exporter la sélection" secondaire />}
          {estAdmin && selection.size === 2 && (() => {
            // Deux lignes cochées, quelles qu'elles soient : deux fiches différentes → fusion des fiches ;
            // deux lignes de la même fiche (doublon dans l'Excel) → fusion des lignes.
            const [l1, l2] = lignesSelection;
            const ids = [...new Set([l1.consultant_id, l2.consultant_id].filter((x): x is string => !!x))];
            const lignesExcel = !l1.id.startsWith("fiche:") && !l2.id.startsWith("fiche:");
            if (ids.length === 2) return <Link href={`/alertes/fusion?a=${ids[0]}&b=${ids[1]}`} className="bouton-primaire"><IconeCopier className="h-4 w-4" />Fusionner ces 2 fiches</Link>;
            if (lignesExcel) {
              const [g, v] = l1.position <= l2.position ? [l1, l2] : [l2, l1];
              return <Link href={`/consultants/fusion-lignes?a=${g.id}&b=${v.id}`} className="bouton-primaire"><IconeCopier className="h-4 w-4" />Fusionner ces 2 lignes</Link>;
            }
            return null;
          })()}
          <button className="ml-auto text-marque-700 hover:underline" onClick={() => setSelection(new Map())}>Tout désélectionner</button>
        </div>
      )}

      {message && (
        <p className={`rounded-lg px-4 py-2 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</p>
      )}

      {/* Téléphone : une fiche compacte par personne (appeler en un geste, ouvrir la fiche) ; le tableau complet reste sur ordinateur. */}
      <ul className="space-y-2 sm:hidden">
        {affichees.map((l) => {
          const v = (c?: ChampFiche) => { const e = c && entetes.find((x) => champs[x] === c); return e ? (l.valeurs[e] ?? "").trim() : ""; };
          const nom = [v("prenom"), v("nom")].filter(Boolean).join(" ") || v("nom_complet") || "—";
          const tel = v("telephone").replace(/[^\d+]/g, "");
          const extrait = l.par_cv && l.consultant_id ? donnees.extraits[l.consultant_id] : undefined;
          return (
            <li key={l.id} className="carte carte-cliquable p-3.5" onPointerDown={l.consultant_id ? () => prechargerFiche(l.consultant_id!) : undefined} onClick={(ev) => { if (l.consultant_id && !(ev.target as HTMLElement).closest("a, button")) setFicheOuverte(l.consultant_id); }}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-nuit">{nom}</div>
                  <div className="truncate text-sm text-slate-500">{v("intitule_poste") || "Poste non renseigné"}</div>
                  <div className="mt-1.5 flex min-w-0 flex-wrap gap-1.5 text-xs">
                    {v("disponibilite") && <span className={`${classePastille(v("disponibilite"))} !block max-w-full truncate`}>{v("disponibilite")}</span>}
                    {v("localisation") && <span className="pastille !block max-w-full truncate">📍 {v("localisation")}</span>}
                    {l.par_cv && <span className="rounded-md bg-violet-50 px-1.5 py-0.5 font-bold text-violet-700">mot dans le CV</span>}
                  </div>
                </div>
                {tel && (
                  <div className="flex shrink-0 gap-2">
                    <BoutonWhatsApp telephone={tel} prenom={v("prenom")} libelle="" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm [&>svg]:h-5 [&>svg]:w-5" />
                    <a href={`tel:${tel}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-lg text-emerald-700 ring-1 ring-emerald-200" aria-label={`Appeler ${nom}`}>☎</a>
                  </div>
                )}
              </div>
              {extrait && <p className="mt-2 text-xs text-slate-500"><TexteSurligne texte={extrait.extrait} /></p>}
            </li>
          );
        })}
        {!affichees.length && <li className="carte p-6 text-center text-sm text-slate-500">Aucune ligne ne correspond aux filtres.</li>}
      </ul>

      <div className="carte hidden overflow-hidden sm:block">
      <div className="max-h-[calc(100vh-15rem)] overflow-auto">
        <table className="w-max min-w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              <th className="sticky top-0 z-30 border-b border-[#e8edf7] bg-[#f5f7fd] px-4 py-3 text-left sm:left-0">
                <span className="flex items-center gap-3">
                  <input type="checkbox" checked={toutesCochees} onChange={basculerPage} aria-label="Sélectionner la page" className="h-4 w-4 accent-marque-600" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">Réf.</span>
                </span>
              </th>
              <th className="sticky top-0 z-20 border-b border-[#e8edf7] bg-[#f5f7fd] px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">CV &amp; fiche</th>
              {colonnes.map((e) => {
                if (fusion && e === colPrenom) {
                  const actifs = [colPrenom, colNom].filter((c) => !!filtres[c!] || tri?.colonne === c);
                  return (
                    <th key="__consultant" className="sticky top-0 z-20 min-w-64 border-b border-[#e8edf7] bg-[#f5f7fd] px-3 py-2 text-left">
                      <div className={`text-[11px] font-bold uppercase tracking-wider ${actifs.length ? "text-marque-600" : "text-slate-500"}`}>Consultant (prénom, nom)</div>
                      {/* Filtrer ou trier sur le prénom seul, le nom seul, ou les deux (un filtre sur chacun). */}
                      <div className="mt-1 flex gap-1">
                        {([[colPrenom!, "Prénom"], [colNom!, "Nom"]] as const).map(([c, l]) => (
                          <button key={c} type="button"
                            onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); if (filtreOuvert?.colonne === c) setFiltreOuvert(null); else ouvrirFiltre(c, Math.min(r.left, window.innerWidth - 300), r.bottom + 4); }}
                            className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 transition ${filtres[c] || tri?.colonne === c ? "bg-marque-600 text-white ring-marque-600" : "bg-white text-slate-500 ring-slate-200 hover:text-nuit"}`}>
                            {l}{tri?.colonne === c && <span>{tri.sens === "asc" ? "▲" : "▼"}</span>}<IconeFiltre className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    </th>
                  );
                }
                const actif = !!filtres[e] || tri?.colonne === e;
                return (
                  <th key={e} className={`${largeur(champs[e])} sticky top-0 z-20 border-b border-[#e8edf7] bg-[#f5f7fd] p-0 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500`}>
                    <button
                      onClick={(ev) => {
                        const r = ev.currentTarget.getBoundingClientRect();
                        if (filtreOuvert?.colonne === e) setFiltreOuvert(null);
                        else ouvrirFiltre(e, Math.min(r.left, window.innerWidth - 300), r.bottom + 4);
                      }}
                      className="group/entete flex w-full items-center justify-between gap-2 px-3 py-3 transition hover:text-nuit">
                      <span className="truncate" title={e}>{e}</span>
                      <span className={`flex items-center gap-0.5 transition ${actif ? "text-marque-600" : "text-slate-300 opacity-0 group-hover/entete:opacity-100"}`}>
                        {tri?.colonne === e && <span className="text-xs">{tri.sens === "asc" ? "▲" : "▼"}</span>}
                        <IconeFiltre className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {affichees.map((l) => {
              const cochee = selection.has(l.id);
              const extrait = l.par_cv && l.consultant_id ? donnees.extraits[l.consultant_id] : undefined;
              return (
                <Fragment key={l.id}>
                <tr
                  onMouseEnter={l.consultant_id ? () => prechargerFiche(l.consultant_id!) : undefined}
                  onClick={(ev) => {
                    // Clic sur la ligne : fiche dans le panneau de droite (sauf case à cocher, lien ou cellule en édition).
                    if (l.consultant_id && !(ev.target as HTMLElement).closest("input, a, button")) setFicheOuverte(l.consultant_id);
                  }}
                  className={`group cursor-pointer ${cochee ? "bg-marque-50" : "bg-white/90 hover:bg-marque-50/70"}`}>
                  <td className={`border-t border-[#eef2ff] px-4 py-3 sm:sticky sm:left-0 sm:z-10 ${cochee ? "bg-marque-50" : "bg-white group-hover:bg-[#f5f8ff]"}`}>
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={cochee} onChange={() => basculer(l)} className="h-4 w-4 accent-marque-600" aria-label={`Ligne ${l.position}`} />
                      <span className="w-12 font-mono text-[13px] tabular-nums text-slate-500">#{l.position}</span>
                    </div>
                  </td>
                  <td className="border-t border-[#eef2ff] px-3 py-3">
                    <div className="flex max-w-40 flex-wrap items-center gap-1">
                      {l.par_cv && <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700" title="Le mot cherché figure dans le texte du CV de cette personne">mot dans le CV</span>}
                      {(() => { const p = pastilleStatut(l.meta?.statut); return p && <span className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold ${p.classes}`}>{p.texte}</span>; })()}
                      {l.consultant_id && l.documents?.word && (
                        <a href={l.documents.word} target="_blank" rel="noreferrer" title="Ouvrir le CV Word (SharePoint)"
                          className="rounded-md bg-[#eff6ff] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1d4ed8] ring-1 ring-[#dbe7ff] hover:bg-marque-100">▤ Word</a>
                      )}
                      {l.consultant_id && l.documents?.email && (
                        <a href={l.documents.email} target="_blank" rel="noreferrer" title="Ouvrir le CV reçu par email (SharePoint)"
                          className="rounded-md bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-bold text-[#b45309] hover:bg-amber-100">CV reçu</a>
                      )}
                      {l.consultant_id && l.documents?.pdf && (
                        <a href={l.documents.pdf} target="_blank" rel="noreferrer" title="Ouvrir le PDF anonymisé (SharePoint)"
                          className="rounded-md bg-[#eff6ff] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1d4ed8] ring-1 ring-[#dbe7ff] hover:bg-marque-100">PDF</a>
                      )}
                      {l.consultant_id && (
                        <button type="button" onClick={() => setFicheOuverte(l.consultant_id)} title="Ouvrir la fiche" className="text-slate-400 hover:text-marque-600">
                          <IconeFiche className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                  {colonnes.map((e) => {
                    if (fusion && e === colPrenom) {
                      const prenom = affiche(colPrenom!, l.valeurs[colPrenom!]), nom = affiche(colNom!, l.valeurs[colNom!]);
                      const lieu = colLieu ? affiche(colLieu, l.valeurs[colLieu]) : "";
                      const initiales = `${prenom.trim()[0] ?? ""}${nom.trim()[0] ?? ""}`.toUpperCase() || "?";
                      const partie = (c: string, v: string, classe: string) => edition?.id === l.id && edition.colonne === c
                        ? <EditeurCellule valeur={l.valeurs[c] ?? ""} onValider={(nv) => { setEdition(null); if (nv.trim() !== (l.valeurs[c] ?? "")) enregistrer([l.id], c, nv); }} onAnnuler={() => setEdition(null)} />
                        : <span onDoubleClick={() => setEdition({ id: l.id, colonne: c })} className={classe} title="Double-cliquez pour modifier">{v || <span className="text-slate-300">—</span>}</span>;
                      return (
                        <td key="__consultant" className="min-w-64 max-w-80 border-t border-[#eef2ff] px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-[13px] font-bold ${couleurInitiales(l.id)}`}>{initiales}</span>
                            <div className="min-w-0">
                              <div className="flex min-w-0 items-center gap-1 truncate text-[14px] font-semibold text-nuit">{partie(colPrenom!, prenom, "truncate")}{partie(colNom!, nom, "truncate")}</div>
                              {lieu && <div className="truncate text-xs text-slate-500">{lieu}</div>}
                            </div>
                          </div>
                        </td>
                      );
                    }
                    const enEdition = edition?.id === l.id && edition.colonne === e;
                    const v = affiche(e, l.valeurs[e]);
                    return (
                      <td key={e} onDoubleClick={() => setEdition({ id: l.id, colonne: e })}
                        className={`${largeur(champs[e])} cursor-default border-t border-[#eef2ff] px-3 py-3 text-slate-700`}>
                        {enEdition ? (
                          <EditeurCellule valeur={l.valeurs[e] ?? ""}
                            onValider={(nv) => { setEdition(null); if (nv.trim() !== (l.valeurs[e] ?? "")) enregistrer([l.id], e, nv); }}
                            onAnnuler={() => setEdition(null)} />
                        ) : (
                          <Cellule valeur={v} champ={champs[e]} />
                        )}
                      </td>
                    );
                  })}
                </tr>
                {extrait && (
                  <tr className={cochee ? "bg-marque-50" : "bg-white/90"}>
                    <td colSpan={colonnes.length + 2} className="px-4 pb-2.5 pt-0">
                      <div className="sm:sticky sm:left-4 max-w-3xl text-[12.5px] leading-snug text-slate-500">
                        <span className="mr-1.5 font-semibold text-violet-700">{extrait.source === "email" ? "CV reçu par email :" : "CV SharePoint :"}</span>
                        <TexteSurligne texte={extrait.extrait} />
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
            {!affichees.length && (
              <tr><td colSpan={colonnes.length + 2} className="p-10 text-center text-zinc-500">Aucune ligne ne correspond aux filtres.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {/* Pagination (maquette) : position dans la liste et numéros de page. */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef2ff] px-4 py-3 text-sm text-slate-500">
        <span>{enCours ? "Enregistrement…" : <>Affichage de <b className="text-nuit">{total ? (pageCourante * PAR_PAGE + 1).toLocaleString("fr-FR") : 0}</b> à <b className="text-nuit">{Math.min(total, (pageCourante + 1) * PAR_PAGE).toLocaleString("fr-FR")}</b> sur <b className="text-nuit">{total.toLocaleString("fr-FR")}</b> consultants</>}</span>
        <Pagination page={pageCourante} pages={pages} onPage={setPage} />
      </div>
      </div>
      {/* Téléphone : pagination simple sous les fiches. */}
      <div className="flex items-center justify-between text-sm text-slate-600 sm:hidden">
        <span>Page {pageCourante + 1} sur {pages}</span>
        <div className="flex gap-2">
          <button className="bouton-secondaire" disabled={pageCourante === 0} onClick={() => setPage(pageCourante - 1)}>←</button>
          <button className="bouton-secondaire" disabled={pageCourante >= pages - 1} onClick={() => setPage(pageCourante + 1)}>→</button>
        </div>
      </div>

      {/* Chiffres du vivier (vrais chiffres ; « — » quand l'outil ne sait pas encore les calculer). */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Chiffre icone="⚡" fond="bg-[#ecfdf3] text-[#15803d]" titre="Disponibles sous 30 jours" valeur={chiffres?.dispo30 ?? null}
          onClick={() => { setRapides(["dispo30"]); setPage(0); }} />
        <Chiffre icone="€" fond="bg-[#eef4ff] text-marque-600" titre="TJM moyen du vivier" valeur={chiffres?.tjm_moyen ?? null} suffixe=" €/j"
          detail={chiffres?.tjm_nombre ? `(${chiffres.tjm_nombre.toLocaleString("fr-FR")} TJM)` : undefined} />
        <Chiffre icone="✓" fond="bg-[#eef4ff] text-marque-600" titre="Dossiers complets" valeur={chiffres?.dossiers_complets != null && chiffres.dossiers_total ? Math.round((chiffres.dossiers_complets / chiffres.dossiers_total) * 100) : null} suffixe=" %"
          detail={chiffres?.dossiers_complets != null ? `(${chiffres.dossiers_complets.toLocaleString("fr-FR")} : CV, coordonnées, dispo, TJM)` : undefined} />
        <Chiffre icone="⌛" fond="bg-[#fef3c7] text-[#b45309]" titre="Missions actives (Trello)" valeur={chiffres?.missions ?? null} detail="en cours" lien="/missions" />
      </div>

      {filtreOuvert && !filtreOuvert.valeurs && (
        <div style={{ left: Math.max(8, filtreOuvert.x), top: filtreOuvert.y }} className="verre fixed z-50 flex w-72 items-center gap-2 rounded-2xl bg-white/85 p-4 text-sm text-slate-500">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-marque-200 border-t-marque-600" />Lecture des valeurs…
        </div>
      )}
      {filtreOuvert?.valeurs && (
        <MenuFiltre
          key={filtreOuvert.colonne}
          colonne={filtreOuvert.colonne}
          position={filtreOuvert}
          // Comme Excel : les choix proposés tiennent compte des autres filtres (calculés par la base).
          valeurs={filtreOuvert.valeurs}
          coches={filtres[filtreOuvert.colonne]}
          onTrier={(sens) => { setTri({ colonne: filtreOuvert.colonne, sens }); setFiltreOuvert(null); }}
          onAppliquer={(vals) => {
            setFiltres((f) => {
              const n = { ...f };
              if (vals === null) delete n[filtreOuvert.colonne];
              else n[filtreOuvert.colonne] = vals;
              return n;
            });
            setPage(0);
            setFiltreOuvert(null);
          }}
          onFermer={() => setFiltreOuvert(null)}
        />
      )}

      {masse && (
        <ModificationMasse
          entetes={entetes}
          nombre={selection.size}
          onAnnuler={() => setMasse(false)}
          onValider={(colonne, valeur) => { setMasse(false); enregistrer([...selection.keys()], colonne, valeur); }}
        />
      )}
    </div>
  );
}

function Cellule({ valeur, champ }: { valeur: string; champ?: ChampFiche }) {
  if (!valeur) return null; // case vide : laissée blanche, plus lisible qu'un tiret
  if (champ === "email") return <a href={`mailto:${valeur}`} className="block truncate text-marque-700 hover:underline" title={valeur}>{valeur}</a>;
  if (/^https?:\/\//i.test(valeur)) {
    return <a href={valeur} target="_blank" rel="noreferrer" className="block truncate text-marque-700 hover:underline" title={valeur}>{valeur.replace(/^https?:\/\/(www\.)?/i, "")}</a>;
  }
  if (champ === "statut" || champ === "disponibilite") return <span className={`${classePastille(valeur)} text-[13px]`}>{valeur}</span>;
  return <span className="block truncate" title={valeur.length > 20 ? valeur : undefined}>{valeur}</span>;
}

function EditeurCellule({ valeur, onValider, onAnnuler }: { valeur: string; onValider: (v: string) => void; onAnnuler: () => void }) {
  const [v, setV] = useState(valeur);
  const fini = useRef(false);
  return (
    <input autoFocus value={v} onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") { fini.current = true; onValider(v); }
        if (e.key === "Escape") { fini.current = true; onAnnuler(); }
      }}
      onBlur={() => { if (!fini.current) onValider(v); }}
      className="w-full min-w-40 rounded border border-marque-400 px-1.5 py-0.5 outline-none ring-2 ring-marque-200" />
  );
}

function MenuFiltre({ colonne, position, valeurs, coches, onTrier, onAppliquer, onFermer }: {
  colonne: string;
  position: { x: number; y: number };
  valeurs: { valeur: string; nombre: number }[];
  coches?: string[];
  onTrier: (sens: "asc" | "desc") => void;
  onAppliquer: (vals: string[] | null) => void;
  onFermer: () => void;
}) {
  const [choix, setChoix] = useState<Set<string>>(new Set(coches ?? valeurs.map((v) => v.valeur)));
  const [cherche, setCherche] = useState("");
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) onFermer(); };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") onFermer(); };
    setTimeout(() => document.addEventListener("mousedown", clic), 0);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche); };
  }, [onFermer]);

  const q = cherche.toLowerCase();
  const listees = valeurs.filter((v) => v.valeur.toLowerCase().includes(q));
  const MAX = 400;
  const toutes = listees.every((v) => choix.has(v.valeur));

  function appliquer() {
    // Avec une recherche, Excel ne garde que les valeurs trouvées et cochées.
    const retenues = q ? listees.filter((v) => choix.has(v.valeur)).map((v) => v.valeur) : [...choix];
    if (!q && retenues.length === valeurs.length) onAppliquer(null);
    else onAppliquer(retenues);
  }

  return (
    <div ref={boite} style={{ left: Math.max(8, position.x), top: position.y }}
      className="verre fixed z-50 w-72 rounded-2xl bg-white/85 p-3 text-sm">
      <div className="mb-2 truncate text-xs font-semibold uppercase tracking-wide text-zinc-500">{colonne}</div>
      <div className="mb-2 grid grid-cols-2 gap-1">
        <button className="bouton-secondaire justify-center" onClick={() => onTrier("asc")}>Trier A → Z</button>
        <button className="bouton-secondaire justify-center" onClick={() => onTrier("desc")}>Trier Z → A</button>
      </div>
      <input autoFocus value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Rechercher une valeur…" className="champ mb-2 w-full" />
      <label className="flex items-center gap-2 border-b border-zinc-100 py-1.5 font-medium">
        <input type="checkbox" className="accent-marque-600" checked={toutes}
          onChange={() => setChoix((c) => { const n = new Set(c); listees.forEach((v) => (toutes ? n.delete(v.valeur) : n.add(v.valeur))); return n; })} />
        (Tout sélectionner)
      </label>
      <div className="max-h-64 overflow-y-auto py-1">
        {listees.slice(0, MAX).map((v) => (
          <label key={v.valeur} className="flex items-center gap-2 rounded px-1 py-1 hover:bg-zinc-50">
            <input type="checkbox" className="accent-marque-600" checked={choix.has(v.valeur)}
              onChange={() => setChoix((c) => { const n = new Set(c); if (n.has(v.valeur)) n.delete(v.valeur); else n.add(v.valeur); return n; })} />
            <span className={`flex-1 truncate ${v.valeur === VIDE ? "italic text-zinc-500" : ""}`}>{v.valeur}</span>
            <span className="text-xs text-zinc-400">{v.nombre}</span>
          </label>
        ))}
        {listees.length > MAX && <p className="px-1 py-1 text-xs text-zinc-500">{listees.length - MAX} autres valeurs : affinez la recherche.</p>}
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button className="bouton-secondaire" onClick={onFermer}>Annuler</button>
        <button className="bouton-primaire" onClick={appliquer}>OK</button>
      </div>
    </div>
  );
}

function ModificationMasse({ entetes, nombre, onAnnuler, onValider }: {
  entetes: string[];
  nombre: number;
  onAnnuler: () => void;
  onValider: (colonne: string, valeur: string) => void;
}) {
  const [colonne, setColonne] = useState(entetes[0]);
  const [valeur, setValeur] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-sm" onClick={onAnnuler}>
      <div className="verre w-full max-w-md rounded-3xl bg-white/85 p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">Modifier {nombre} ligne(s)</h2>
        <p className="mt-1 text-sm text-zinc-500">La même valeur sera écrite dans la colonne choisie pour toutes les lignes sélectionnées. Laissez vide pour effacer.</p>
        <label className="mt-4 block text-sm font-medium">Colonne
          <select value={colonne} onChange={(e) => setColonne(e.target.value)} className="champ mt-1 w-full">
            {entetes.map((e) => <option key={e}>{e}</option>)}
          </select>
        </label>
        <label className="mt-3 block text-sm font-medium">Nouvelle valeur
          <input autoFocus value={valeur} onChange={(e) => setValeur(e.target.value)} className="champ mt-1 w-full" placeholder="ex. Disponible, 01/12/2026…" />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button className="bouton-secondaire" onClick={onAnnuler}>Annuler</button>
          <button className="bouton-primaire" onClick={() => onValider(colonne, valeur)}>Appliquer à {nombre} ligne(s)</button>
        </div>
      </div>
    </div>
  );
}

/** Pastilles « Filtres rapides » (maquette du 29/11/2026) : couleur quand le filtre est actif. */
const PUCES: [FiltreRapide, string, string][] = [
  ["dispo15", "Disponibles sous 15 jours", "bg-[#dcfce7] text-[#15803d] ring-[#bbf7d0]"],
  ["dispo30", "Sous 30 jours", "bg-[#dcfce7] text-[#15803d] ring-[#bbf7d0]"],
  ["tjm650", "TJM < 650 €/j", "bg-[#eff6ff] text-[#1d4ed8] ring-[#dbe7ff]"],
  ["cv", "CV analysé", "bg-[#eff6ff] text-[#1d4ed8] ring-[#dbe7ff]"],
  ["semaine", "Ajoutés cette semaine", "bg-[#eff6ff] text-[#1d4ed8] ring-[#dbe7ff]"],
  ["a_verifier", "Dispo à vérifier", "bg-[#fef3c7] text-[#b45309] ring-[#fde68a]"],
  ["unitech", "Unitech en mission", "bg-[#eff6ff] text-[#1d4ed8] ring-[#dbe7ff]"],
  ["ailleurs", "En mission ailleurs", "bg-[#fef3c7] text-[#b45309] ring-[#fde68a]"],
  ["ne_pas_contacter", "Ne pas contacter", "bg-red-50 text-red-700 ring-red-200"],
];

/** Couleur stable du carré d'initiales. */
function couleurInitiales(id: string): string {
  const c = ["bg-[#eef4ff] text-[#1d4ed8]", "bg-[#ecfdf3] text-[#15803d]", "bg-[#fdf2f8] text-[#be185d]", "bg-[#fff7ed] text-[#c2410c]", "bg-[#f5f3ff] text-[#6d28d9]", "bg-[#ecfeff] text-[#0e7490]"];
  let h = 0; for (const x of id) h = (h * 31 + x.charCodeAt(0)) >>> 0;
  return c[h % c.length];
}

/** Numéros de page : première, voisines, dernière. */
function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const nums = [...new Set([0, page - 1, page, page + 1, pages - 1].filter((p) => p >= 0 && p < pages))].sort((a, b) => a - b);
  const btn = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-semibold transition disabled:opacity-30";
  return (
    <div className="flex items-center gap-1">
      <button className={`${btn} text-slate-500 hover:bg-slate-100`} disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Page précédente">‹</button>
      {nums.map((p, i) => (
        <Fragment key={p}>
          {i > 0 && p - nums[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
          <button className={`${btn} ${p === page ? "bg-marque-600 text-white" : "text-slate-600 hover:bg-slate-100"}`} onClick={() => onPage(p)}>{p + 1}</button>
        </Fragment>
      ))}
      <button className={`${btn} text-slate-500 hover:bg-slate-100`} disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Page suivante">›</button>
    </div>
  );
}

/** Tuile chiffrée du bas de l'écran ; « Bientôt » = fonction prévue, pas encore active. */
function Chiffre({ icone, fond, titre, valeur, suffixe, detail, bientot, onClick, lien }: {
  icone: string; fond: string; titre: string; valeur: number | null; suffixe?: string; detail?: string; bientot?: boolean; onClick?: () => void; lien?: string;
}) {
  const contenu = (
    <>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${fond}`}>{icone}</span>
      <div className="min-w-0 text-left">
        <div className="flex items-center gap-2 text-sm text-slate-500">{titre}{bientot && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-500">Bientôt</span>}</div>
        <div className="text-2xl font-extrabold tracking-tight text-nuit tabular-nums">{valeur === null ? "—" : `${valeur.toLocaleString("fr-FR")}${suffixe ?? ""}`}
          {detail && <span className="ml-1.5 text-xs font-medium text-slate-500">{detail}</span>}</div>
      </div>
    </>
  );
  const classe = `carte flex items-center gap-4 p-4 ${bientot ? "bientot" : onClick || lien ? "transition hover:ring-1 hover:ring-marque-200" : ""}`;
  if (bientot) return <div className={classe} title="Fonction prévue, pas encore active">{contenu}</div>;
  if (lien) return <Link href={lien} className={classe}>{contenu}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={classe}>{contenu}</button>;
  return <div className={classe}>{contenu}</div>;
}

const RAPIDES = [["disponibles", "Disponibles maintenant"], ["dispo15", "Disponibles sous 15 jours"], ["dispo30", "Disponibles sous 30 jours"], ["tjm650", "TJM chiffré inférieur à 650 €"], ["a_verifier", "Disponibilité à vérifier (> 3 mois)"], ["semaine", "Ajoutés cette semaine"], ["cv", "CV analysé"],
  ["unitech", "Consultants Unitech en mission"], ["ailleurs", "En mission ailleurs"], ["ne_pas_contacter", "Ne pas contacter"]] as const;

function Pastille({ texte, onRetirer }: { texte: string; onRetirer: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-marque-50 py-1 pl-3 pr-1.5 text-xs font-semibold text-marque-700 ring-1 ring-marque-100">
      {texte}
      <button type="button" onClick={onRetirer} aria-label={`Retirer : ${texte}`} className="rounded-full px-1 text-marque-400 hover:text-marque-700">✕</button>
    </span>
  );
}

/** Bouton « Filtres » : vues (toute la base, arrivées du jour) et filtres rapides, dans un panneau qui s'ouvre au clic. */
function PanneauFiltres({ vues, vueActive, onVue, rapides, onRapides, desactive }: {
  vues: { cle: string; nom: string; nombre: number | null }[]; vueActive: string; onVue: (cle: string) => void;
  rapides: FiltreRapide[]; onRapides: (r: FiltreRapide[]) => void; desactive: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false); };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche); };
  }, [ouvert]);
  const nbActifs = Number(!!vueActive) + rapides.length;
  const ligne = "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-nuit hover:bg-slate-50";
  return (
    <div ref={boite} className="relative shrink-0">
      <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} className="bouton-secondaire py-2.5">
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-slate-500" aria-hidden><path d="M3 4.75A.75.75 0 013.75 4h12.5a.75.75 0 01.53 1.28L12 10.06v4.19a.75.75 0 01-.33.62l-2.5 1.67a.75.75 0 01-1.17-.62v-5.86L3.22 5.28A.75.75 0 013 4.75z" /></svg>
        Filtres{nbActifs > 0 && <span className="rounded-full bg-marque-600 px-1.5 text-xs font-bold text-white">{nbActifs}</span>}
      </button>
      {ouvert && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 space-y-3 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
          <div>
            <div className="px-2.5 pb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Afficher</div>
            {vues.map((o) => (
              <label key={o.cle} className={ligne}>
                <input type="radio" name="vue" checked={o.cle === vueActive} onChange={() => onVue(o.cle)} className="accent-marque-600" />
                <span className="flex-1">{o.nom}</span>
                {o.cle && <span className="rounded-md bg-slate-100 px-1.5 text-xs font-bold text-slate-500">{o.nombre ?? "…"}</span>}
              </label>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-2">
            <div className="px-2.5 pb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Filtrer</div>
            {RAPIDES.map(([f, libelle]) => (
              <label key={f} className={`${ligne} ${desactive ? "opacity-50" : ""}`}>
                <input type="checkbox" disabled={desactive} checked={rapides.includes(f)} onChange={(e) => onRapides(e.target.checked ? [...rapides, f] : rapides.filter((x) => x !== f))} className="h-4 w-4 accent-marque-600" />
                {libelle}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Actions de l'écran : « Nouveau consultant » bien visible ; menu « Excel » (export, import) pour les administrateurs. */
function MenuActions({ ongletId, criteres, nombre, estAdmin }: { ongletId: string; criteres: CriteresTableau; nombre: number; estAdmin: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false); };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche); };
  }, [ouvert]);
  const element = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-nuit transition hover:bg-slate-50 disabled:opacity-50";
  return (
    <div className="flex shrink-0 items-center gap-2">
      {estAdmin && (
        <div ref={boite} className="relative">
          <button type="button" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} className="bouton-secondaire">
            <IconeExport className="h-4 w-4" />Excel
            <svg viewBox="0 0 20 20" fill="currentColor" className={`h-4 w-4 text-slate-400 transition ${ouvert ? "rotate-180" : ""}`} aria-hidden><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" /></svg>
          </button>
          {ouvert && (
            <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-slate-200">
              <form method="post" action="/tableau/export">
                <input type="hidden" name="onglet" value={ongletId} />
                {/* Toutes les lignes retenues par la recherche et les filtres (retrouvées par la base au moment de l'export). */}
                <input type="hidden" name="criteres" value={JSON.stringify({ ...criteres, page: 0 })} />
                <button disabled={!nombre} className={element}>
                  <IconeExport className="h-4 w-4 shrink-0 text-marque-600" />
                  <span>Exporter <span className="text-slate-500">({nombre.toLocaleString("fr-FR")} lignes)</span></span>
                </button>
              </form>
              <Link href="/parametres/import" className={element}><IconeImport className="h-4 w-4 shrink-0 text-marque-600" />Importer un fichier</Link>
            </div>
          )}
        </div>
      )}
      <Link href="/consultants/nouveau" className="bouton-primaire"><IconePlus className="h-4 w-4" />Nouveau consultant</Link>
    </div>
  );
}

function FormulaireExport({ ongletId, ids, libelle, secondaire }: { ongletId: string; ids: string[]; libelle: string; secondaire?: boolean }) {
  return (
    <form method="post" action="/tableau/export">
      <input type="hidden" name="onglet" value={ongletId} />
      <input type="hidden" name="ids" value={JSON.stringify(ids)} />
      <button disabled={!ids.length} className={secondaire ? "bouton-secondaire" : "bouton-primaire"}>
        <IconeExport className="h-4 w-4" />{libelle}
      </button>
    </form>
  );
}
