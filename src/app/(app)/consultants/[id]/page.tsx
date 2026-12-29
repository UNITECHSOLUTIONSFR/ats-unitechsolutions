import Link from "next/link";
import ChampStatut from "./champ-statut";
import { TypeContrat } from "../type-contrat";
import { LIBELLES_STATUT, pastilleStatut } from "@/lib/metier/statuts";
import { LectureCVEnCours } from "./lecture-cv";
import { BoutonWhatsApp } from "../../whatsapp";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { journaliser } from "@/lib/acces";
import { clientSupabaseServeur, utilisateurConnecte } from "@/lib/supabase/serveur";
import { formaterTelephone } from "@/lib/metier/telephone";
import { champsParEntete } from "@/lib/import/excel";
import FormulaireFiche from "./formulaire-fiche";
import BlocRGPD from "./rgpd";
import AjoutCV from "./ajout-cv";
import NotesEquipe from "./notes-equipe";
import SuiviFiche from "./suivi-fiche";
import type { TypeNote } from "@/lib/consultants/types-note";
import BlocCVUnitech from "./cv-unitech";
import { Suspense } from "react";
import { ApercuDuCV, EvaluationMission, MissionsPourLui } from "./blocs-mission";

// Génération du CV Unitech (IA + SharePoint) : jusqu'à 2 minutes.
export const maxDuration = 300;
import { frise, type Evenement } from "@/lib/consultants/historique";

const COULEUR_EVENEMENT: Record<Evenement["type"], string> = {
  modification: "bg-marque-500", note: "bg-rose-400", email: "bg-amber-400", mission: "bg-emerald-500", document: "bg-sky-400", relance: "bg-violet-500", creation: "bg-slate-400",
};

const TYPES_DOC: Record<string, string> = { word_nominatif: "Word nominatif", pdf_anonyme: "PDF anonymisé", autre: "Autre" };
const STATUTS_PROPOSITION: Record<string, string> = {
  propose: "Proposé", appele: "Appelé", envoye_client: "Envoyé au client", retenu: "Retenu", refuse: "Refusé",
};

export default async function FicheConsultant({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cv?: string; mission?: string; erreur?: string; doublon?: string }> }) {
  const { cv: avertissementCV, mission: missionId, erreur, doublon } = await searchParams;
  const { id } = await params;
  const supabase = await clientSupabaseServeur();
  if (!supabase) redirect("/");
  // Vérification du compte et lectures en même temps (la base applique les règles d'accès à chaque lecture).
  // Promesse unique (sinon la requête partirait deux fois).
  const fiche = Promise.resolve(supabase.from("consultants").select("*").eq("id", id).maybeSingle());
  // Frise lue en même temps que la fiche (plus d'attente en deux temps).
  const [utilisateur, { data: c }, evenements, { data: profil }, { data: competences }, { data: documents }, { data: propositions }, { data: missionsOuvertes }, { data: cvGeneres }, { data: onglet }, { data: ligneExcel }, { data: notesBrutes }, { data: equipe }] = await Promise.all([
    utilisateurConnecte(),
    fiche,
    frise(supabase, id, fiche.then((r) => r.data)),
    supabase.from("profils").select("annees_experience, seniorite, secteurs, langues, certifications, resume, modele").eq("consultant_id", id).maybeSingle(),
    supabase.from("consultant_competences").select("annees, niveau, competences(nom_canonique)").eq("consultant_id", id).order("annees", { ascending: false, nullsFirst: false }),
    supabase.from("documents").select("id, type, nom_fichier, url_web, modifie_sharepoint_le, statut_association").eq("consultant_id", id).eq("supprime_sharepoint", false),
    supabase.from("propositions").select("statut, score, updated_at, missions(id, intitule, client)").eq("consultant_id", id).order("updated_at", { ascending: false }),
    supabase.from("missions").select("id, intitule, client").eq("statut", "ouverte").order("created_at", { ascending: false }),
    supabase.from("cv_unitech_generes").select("id, created_at, word_nom, word_url, pdf_nom, pdf_url, pdf_genere_le, dossier, missions(intitule, client)").eq("consultant_id", id).order("created_at", { ascending: false }).limit(10),
    // Colonnes du fichier de suivi sans champ dédié : modifiables depuis la fiche.
    supabase.from("tableau_onglets").select("entetes").eq("principal", true).maybeSingle(),
    supabase.from("tableau_lignes").select("valeurs").eq("consultant_id", id).limit(1).maybeSingle(),
    // Notes de l'équipe (datées et signées) et noms des auteurs.
    supabase.from("notes_consultant").select("id, texte, created_at, auteur, type").eq("consultant_id", id).order("created_at", { ascending: false }).limit(100),
    supabase.rpc("responsables_possibles"),
  ]);
  const nomAuteur = new Map(((equipe ?? []) as { id: string; nom: string }[]).map((u) => [u.id, u.nom]));
  const notesEquipe = (notesBrutes ?? []).map((n) => ({ id: n.id as string, texte: n.texte as string, type: (n.type as TypeNote) ?? "note", date: n.created_at as string, auteur: (n.auteur && nomAuteur.get(n.auteur as string)) || "Un membre de l'équipe" }));
  if (!utilisateur) redirect("/");
  if (!c) notFound();
  // Journal d'accès écrit après l'envoi de la page.
  after(() => journaliser(supabase, utilisateur.id, "consultation", id));

  const { majDispo, dispoAncienne } = etatDisponibilite(c.disponibilite_maj_le);
  const pdf = (documents ?? []).find((d) => d.type === "pdf_anonyme");
  const cvUnitech = (cvGeneres ?? [])[0] as { pdf_url: string | null; pdf_nom: string | null; word_url: string; word_nom: string } | undefined;

  return (
    <div className="space-y-6">
      {erreur && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-800 ring-1 ring-red-200">
          {erreur.slice(0, 300)}{doublon && /^[0-9a-f-]{36}$/.test(doublon) && <> <Link href={`/consultants/${doublon}`} className="font-semibold underline">Ouvrir l&apos;autre fiche</Link></>}
        </p>
      )}
      {c.cv_en_lecture && <LectureCVEnCours depuis={c.cv_en_lecture as string} />}
      {!c.cv_en_lecture && c.cv_lecture_message && <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">CV : {String(c.cv_lecture_message).slice(0, 300)}</p>}
      {avertissementCV && <p className="rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">{avertissementCV.slice(0, 200)}</p>}
      {/* En-tête : identité et actions rapides */}
      {/* Même en-tête que le panneau de l'écran Consultants (décision 5 du 29/11/2026). */}
      <div className="relative overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-[#0a1128] via-[#0f2a5c] to-marque-600 p-4 text-white sm:p-6 shadow-[0_24px_48px_-28px_rgba(10,17,40,0.6)]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-white/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-3 sm:gap-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-16 sm:w-16 bg-white/20 text-xl font-bold ring-1 ring-white/30 backdrop-blur">
            {`${c.prenom?.[0] ?? ""}${c.nom?.[0] ?? ""}`.replace("—", "").toUpperCase() || "?"}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-bold tracking-[-0.03em] sm:text-3xl">{c.prenom} {c.nom} <span className="font-mono text-base font-medium text-white/60">{c.trigramme}</span></h1>
            <p className="text-white/80">{c.intitule_poste ?? "Poste non renseigné"}{c.localisation ? ` · ${c.localisation}` : ""}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {(() => {
                const p = pastilleStatut(c.statut);
                if (!p) return <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-medium ring-1 ring-white/25">{LIBELLES_STATUT[c.statut] ?? c.statut}</span>;
                const detail = c.statut === "ne_pas_contacter" ? c.statut_motif : [c.mission_client, c.mission_fin ? `fin le ${new Date(c.mission_fin).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : null].filter(Boolean).join(" · ");
                return <span className={`rounded-full px-2.5 py-0.5 font-bold ${p.classes}`}>{p.texte}{detail ? ` · ${detail}` : ""}</span>;
              })()}
              <span className={`rounded-full px-2.5 py-0.5 font-medium ring-1 ${dispoAncienne ? "bg-amber-400/30 ring-amber-200/50" : "bg-white/20 ring-white/25"}`}>
                {c.disponibilite ?? (c.disponible_le ? `Disponible le ${new Date(c.disponible_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : "Disponibilité non renseignée")}
              </span>
            </div>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            {c.telephone_e164 && <a href={`tel:${c.telephone_e164}`} className="flex min-h-11 items-center justify-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-nuit shadow-md hover:shadow-lg">☎ <span className="ml-1 sm:hidden">Appeler</span><span className="ml-1 hidden sm:inline">{formaterTelephone(c.telephone_e164)}</span></a>}
            <BoutonWhatsApp telephone={c.telephone_e164} prenom={c.prenom} className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white shadow-md hover:brightness-95" />
            {c.email && <a href={`mailto:${c.email}`} className="flex min-h-11 items-center justify-center rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 hover:bg-white/25">✉ Email</a>}
          </div>
        </div>
      </div>

      <TypeContrat consultantId={c.id} valeur={c.type_contrat ?? null} />

      {/* Venant d'une mission : l'évaluation pour cette mission, en premier */}
      {missionId && /^[0-9a-f-]{36}$/.test(missionId) && (
        <Suspense fallback={<div className="squelette h-56" />}><EvaluationMission consultantId={c.id} missionId={missionId} /></Suspense>
      )}
      <Suspense fallback={<div className="squelette h-24" />}><MissionsPourLui consultantId={c.id} /></Suspense>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <section className="space-y-4 lg:col-span-2">
          <div className="carte p-4 sm:p-6">
            <h2 className="titre-section">Profil</h2>
            {profil ? (
              <div className="mt-2 space-y-2 text-sm">
                <p className="text-slate-700">{profil.resume}</p>
                <p className="text-slate-600">
                  {profil.annees_experience ? `${profil.annees_experience} ans d'expérience` : ""}{profil.seniorite ? ` · ${profil.seniorite}` : ""}
                  {profil.secteurs?.length ? ` · Secteurs : ${profil.secteurs.join(", ")}` : ""}
                </p>
                {!!profil.certifications?.length && <p className="text-slate-600">Certifications : {profil.certifications.join(", ")}</p>}
              </div>
            ) : <p className="mt-2 text-sm text-slate-500">CV pas encore analysé.</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(competences ?? []).map((k, i) => (
                <span key={i} className="pastille bg-marque-50/90 text-marque-700 ring-marque-100">
                  {(k.competences as unknown as { nom_canonique: string } | null)?.nom_canonique}{k.annees ? ` · ${k.annees} an(s)` : ""}
                </span>
              ))}
            </div>
          </div>

          {/* Le CV vient après le résumé du profil : on le lit quand le résumé donne envie d'en savoir plus. */}
          <Suspense fallback={<div className="squelette h-[480px]" />}><ApercuDuCV consultantId={c.id} /></Suspense>
          <AjoutCV id={c.id} aDejaUnCV={(documents ?? []).some((d) => d.type === "word_nominatif")} />
          <div className="carte p-6 text-sm">
            <h2 className="titre-section">Informations du fichier de suivi</h2>
            <ul className="mt-2 space-y-1">
              {c.email_2 && <li><span className="text-slate-500">Email 2 : </span>{c.email_2}</li>}
              {c.commentaire_email && <li><span className="text-slate-500">Commentaire email : </span>{c.commentaire_email}</li>}
              {c.experience && <li><span className="text-slate-500">Expérience : </span>{c.experience}</li>}
              {c.tjm_salaire && <li><span className="text-slate-500">TJM / Salaire : </span>{c.tjm_salaire}</li>}
              {c.linkedin && <li><span className="text-slate-500">LinkedIn : </span><Lien valeur={c.linkedin} /></li>}
              {c.cv_lien && <li><span className="text-slate-500">CV : </span><Lien valeur={c.cv_lien} /></li>}
            </ul>
            {(c.donnees_excel ?? []).map((d: { ligne: number; valeurs: Record<string, string> }, i: number) => (
              <details key={`${d.ligne}-${i}`} className="mt-2">
                <summary className="cursor-pointer text-slate-500">Toutes les colonnes du fichier de suivi</summary>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  {Object.entries(d.valeurs).map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="break-all">{v}</dd></div>
                  ))}
                </dl>
              </details>
            ))}
          </div>

          <div className="carte p-6">
            <h2 className="titre-section">Documents</h2>
            {/* CV Unitech le plus récent : le PDF s'il existe, sinon le Word ; « manquant » seulement s'il n'y a rien. */}
            {cvUnitech ? (
              <p className="mt-2 text-sm">
                <span className="text-slate-500">CV Unitech : </span>
                <a href={cvUnitech.pdf_url ?? cvUnitech.word_url} target="_blank" rel="noreferrer" className="lien break-all font-semibold">
                  {cvUnitech.pdf_url ? `PDF · ${cvUnitech.pdf_nom ?? "CV Unitech"}` : `Word · ${cvUnitech.word_nom}`}
                </a>
              </p>
            ) : !pdf && <p className="mt-2 text-sm text-amber-700">PDF anonymisé manquant</p>}
            <ul className="mt-2 space-y-1 text-sm">
              {(documents ?? []).map((d) => (
                <li key={d.id}>
                  <span className="text-slate-500">{TYPES_DOC[d.type]} : </span>
                  {d.url_web?.includes("sharepoint.com") || d.url_web?.startsWith("/api/documents/") ? <a href={d.url_web} target="_blank" rel="noreferrer" className="lien break-all">{d.nom_fichier}</a> : d.nom_fichier}
                </li>
              ))}
            </ul>
          </div>

          <div className="carte p-6">
            <h2 className="titre-section">Propositions</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {(propositions ?? []).map((p, i) => {
                const m = p.missions as unknown as { id: string; intitule: string; client: string | null } | null;
                return (
                  <li key={i}>
                    <Link href={`/missions/${m?.id}`} className="hover:underline">{m?.intitule}</Link>
                    {m?.client ? ` (${m.client})` : ""} — {STATUTS_PROPOSITION[p.statut]}{p.score ? ` · score ${Math.round(p.score)}` : ""}
                  </li>
                );
              })}
              {!propositions?.length && <li className="text-slate-500">Aucune.</li>}
            </ul>
          </div>

          <div className="carte p-6">
            <h2 className="titre-section">Historique</h2>
            <ol className="mt-3 space-y-3 border-l border-slate-200 pl-5">
              {evenements.map((e, k) => (
                <li key={k} className="relative text-sm">
                  <span className={`absolute -left-[26px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${COULEUR_EVENEMENT[e.type]}`} />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium text-nuit">{e.lien ? <Link href={e.lien} className="hover:underline">{e.titre}</Link> : e.titre}</span>
                    <span className="text-xs tabular-nums text-slate-400">{new Date(e.date).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}</span>
                  </div>
                  {e.detail && <div className="break-words text-slate-500 [overflow-wrap:anywhere]">{e.detail}</div>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="space-y-4">
        <Suspense fallback={<div className="squelette h-40" />}>
          <SuiviFiche supabase={supabase} consultantId={c.id} moi={utilisateur.id} equipe={(equipe ?? []) as { id: string; nom: string }[]} />
        </Suspense>
        <NotesEquipe consultantId={c.id} notes={notesEquipe} />
        <FormulaireFiche>
          <h2 className="titre-section">Modifier la fiche</h2>
          <input type="hidden" name="id" value={c.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ nom="prenom" libelle="Prénom" valeur={c.prenom === "—" ? "" : c.prenom} />
            <Champ nom="nom" libelle="Nom" valeur={c.nom} />
          </div>
          <Champ nom="trigramme" libelle="Trigramme" valeur={c.trigramme} />
          <Champ nom="telephone" libelle="Téléphone" valeur={formaterTelephone(c.telephone_e164) || c.telephone_brut} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ nom="email" libelle="Email" valeur={c.email} />
            <Champ nom="email_2" libelle="Email 2" valeur={c.email_2} />
          </div>
          <Champ nom="intitule_poste" libelle="Intitulé de poste" valeur={c.intitule_poste} />
          <Champ nom="localisation" libelle="Localisation" valeur={c.localisation} />
          <label className="block">
            <span className="text-slate-600">Mobilité</span>
            <input name="mobilite" list="mobilites" defaultValue={c.mobilite ?? ""} placeholder="Ex. Île-de-France" className="champ mt-1 w-full" />
            <datalist id="mobilites">{MOBILITES.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <Champ nom="disponibilite" libelle="Disponibilité (texte)" valeur={c.disponibilite} />
          <Champ nom="disponible_le" libelle="Disponible le" valeur={c.disponible_le} type="date" />
          <p className={`text-xs ${dispoAncienne ? "text-amber-700" : "text-slate-500"}`}>
            {majDispo ? `Disponibilité mise à jour le ${majDispo.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : "Disponibilité jamais mise à jour"}
            {dispoAncienne ? " — à vérifier (plus de 3 mois)" : ""}
          </p>
          <ChampStatut statut={c.statut} client={c.mission_client ?? null} fin={c.mission_fin ?? null} motif={c.statut_motif ?? null} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ nom="experience" libelle="Expérience (Excel)" valeur={c.experience} />
            <Champ nom="tjm_salaire" libelle="TJM / salaire" valeur={c.tjm_salaire} />
          </div>
          <Champ nom="linkedin" libelle="LinkedIn" valeur={c.linkedin} />
          <Champ nom="cv_lien" libelle="Lien du CV" valeur={c.cv_lien} />
          <Champ nom="commentaire_email" libelle="Commentaire email" valeur={c.commentaire_email} />
          <label className="block">
            <span className="text-slate-600">Notes du fichier de suivi (colonne Excel)</span>
            <textarea name="notes" defaultValue={c.notes ?? ""} rows={4} className="champ mt-1 w-full" />
          </label>
          {/* Profil lu dans le CV : corrigeable à la main (le matching en tient compte). */}
          <fieldset className="space-y-3 rounded-2xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Profil (CV)</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ nom="annees_experience" libelle="Années d'expérience" valeur={profil?.annees_experience == null ? null : String(profil.annees_experience)} type="number" />
              <label className="block">
                <span className="text-slate-600">Séniorité</span>
                <select name="seniorite" defaultValue={profil?.seniorite ?? ""} className="champ mt-1 w-full">
                  <option value="">Non précisée</option><option value="junior">Junior</option><option value="confirme">Confirmé</option>
                  <option value="senior">Senior</option><option value="expert">Expert</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-slate-600">Résumé</span>
              <textarea name="resume" defaultValue={profil?.resume ?? ""} rows={3} className="champ mt-1 w-full" />
            </label>
            <label className="block">
              <span className="text-slate-600">Compétences (séparées par des virgules)</span>
              <textarea name="competences" defaultValue={((competences ?? []) as unknown as { competences: { nom_canonique: string } | null }[]).map((k) => k.competences?.nom_canonique).filter(Boolean).join(", ")} rows={3} className="champ mt-1 w-full" />
            </label>
          </fieldset>
          {/* Autres colonnes du fichier de suivi (sans champ dédié) : modifiables ici, recopiées dans l'Excel. */}
          {(() => {
            const entetes = (onglet?.entetes as string[] | undefined) ?? [];
            const lies = champsParEntete(entetes, entetes);
            const valeurs = ((ligneExcel?.valeurs as Record<string, string> | undefined) ?? (c.colonnes_tableau as Record<string, string> | null) ?? {});
            const libres = entetes.filter((e) => !lies[e]);
            return libres.length ? (
              <fieldset className="space-y-3 rounded-2xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Autres colonnes du fichier de suivi</legend>
                {libres.map((e) => (
                  <label key={e} className="block">
                    <span className="text-slate-600">{e}</span>
                    <input name={`col:${e}`} defaultValue={valeurs[e] ?? ""} className="champ mt-1 w-full" />
                    <input type="hidden" name={`avant:${e}`} value={valeurs[e] ?? ""} />
                  </label>
                ))}
              </fieldset>
            ) : null;
          })()}
          <p className="text-xs text-slate-500">Chaque modification est reportée partout : tableau Consultants, fichier Excel de suivi (la nuit), noms des CV dans SharePoint, matching.</p>
        </FormulaireFiche>
          <BlocCVUnitech consultantId={c.id} enPreparation={c.cv_unitech_en_cours as string | null} message={c.cv_unitech_message as string | null} missions={missionsOuvertes ?? []} generes={(cvGeneres ?? []).map((g) => {
            const m = g.missions as unknown as { intitule: string; client: string | null } | null;
            return { id: g.id, date: g.created_at, mission: m ? `${m.intitule}${m.client ? ` · ${m.client}` : ""}` : null, dossier: g.dossier, word: { nom: g.word_nom, url: g.word_url }, pdf: g.pdf_url ? { nom: g.pdf_nom ?? "", url: g.pdf_url } : null, pdfLe: g.pdf_genere_le };
          })} />
          {utilisateur.role === "admin" && <BlocRGPD id={c.id} trigramme={c.trigramme} />}
        </div>
      </div>
    </div>
  );
}

/** Suggestions de mobilité (texte libre possible). */
const MOBILITES = ["Paris", "Île-de-France", "France", "Europe", "Monde entier", "Télétravail uniquement"];

function Champ({ nom, libelle, valeur, type = "text" }: { nom: string; libelle: string; valeur: string | null; type?: string }) {
  return (
    <label className="block">
      <span className="text-slate-600">{libelle}</span>
      <input name={nom} type={type} defaultValue={valeur ?? ""} className="champ mt-1 w-full" />
    </label>
  );
}

/** Disponibilité « ancienne » si elle n'a pas été mise à jour depuis plus de 3 mois. */
function etatDisponibilite(maj: string | null) {
  const majDispo = maj ? new Date(maj) : null;
  const dispoAncienne = !majDispo || Date.now() - majDispo.getTime() > 90 * 86_400_000;
  return { majDispo, dispoAncienne };
}

function Lien({ valeur }: { valeur: string }) {
  return /^https?:\/\//.test(valeur)
    ? <a href={valeur} target="_blank" rel="noreferrer" className="break-all text-marque-700 hover:underline">{valeur}</a>
    : <span className="break-all">{valeur}</span>;
}
