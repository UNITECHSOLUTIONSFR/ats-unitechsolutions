import { Suspense } from "react";
import Link from "next/link";
import { SEUIL_URGENCE_JOURS } from "@/lib/missions/urgence";

/** Date du jour (+ n jours) à Paris, AAAA-MM-JJ. */
const jourParis = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
import { exigerUtilisateur } from "@/lib/acces";
import { premiersProfils } from "@/lib/matching/stockage";
import { estPertinent, noteAffichee } from "@/lib/matching/classement";
import { statsAccueil } from "@/lib/accueil/stats";
import { FILTRE_MES_MISSIONS } from "@/lib/missions/responsables";
import { alerteVisible } from "@/lib/alertes/libelles";
import BilanAdmin from "./bilan-admin";
import MaJournee from "./ma-journee";
import { IconeAlerte, IconeMallette, IconePersonnes, IconeTableau } from "./icones";

const LIBELLES_ALERTES: Record<string, string> = {
  doublon_possible: "Doublons possibles", telephone_invalide: "Téléphones à vérifier", nom_manquant: "Noms manquants",
  cv_illisible: "CV à vérifier", association_douteuse: "Associations CV à vérifier", disponibilite_ancienne: "Disponibilités anciennes", autre: "Fiches à compléter", cv_a_rattacher: "CV à rattacher", conflit_excel: "Conflits Excel",
};

export default async function Accueil() {
  const { utilisateur, supabase } = await exigerUtilisateur();
  // Tout est lu en même temps : l'accueil s'affiche en une fois. Chiffres communs à tous : préparés côté serveur (voir statsAccueil).
  const estAdmin = utilisateur.role === "admin";
  const [{ consultants, cvs, missionsOuvertes, typesAlertes }, { data: nouveaux }, { data: missions }, { count: nouveauxSemaine }, { count: urgentes }] = await Promise.all([
    statsAccueil(),
    supabase.from("consultants").select("id, prenom, nom, intitule_poste, source, created_at").neq("source", "import_excel").gte("created_at", depuisJours(7))
      .order("created_at", { ascending: false }).limit(6),
    // Mes missions ouvertes (et celles à assigner), les plus récentes d'abord.
    supabase.from("missions").select("id, intitule, client, created_at, responsable_id").eq("statut", "ouverte").or(FILTRE_MES_MISSIONS(utilisateur.id))
      .order("created_at", { ascending: false }).limit(4),
    // Badge « +N cette sem. » de la tuile Consultants (fiches créées ces 7 derniers jours).
    supabase.from("consultants").select("id", { count: "exact", head: true }).gte("created_at", depuisJours(7)),
    // Missions urgentes (règle du 29/11/2026) : ouvertes, date limite dans 2 jours ou moins (pas encore dépassée).
    supabase.from("missions").select("id", { count: "exact", head: true }).eq("statut", "ouverte")
      .gte("date_limite", jourParis(0)).lte("date_limite", jourParis(SEUIL_URGENCE_JOURS)),
  ]);
  // Une seule lecture pour toutes les missions affichées (lancée tout de suite, attendue par chaque carte).
  const profilsDesMissions = chargerProfilsDesMissions(supabase, (missions ?? []).map((m) => m.id as string));
  const parType = new Map<string, number>();
  // Les recruteurs ne voient que les cas qui les concernent (aucune alerte technique).
  for (const [type, n] of Object.entries(typesAlertes)) if (alerteVisible(type, estAdmin)) parType.set(type, n);
  const alertes = [...parType.values()].reduce((t, n) => t + n, 0);
  const prenom = (utilisateur.nomAffiche ?? "").split(" ")[0];

  return (
    <div className="space-y-6">
      {/* En-tête (maquette du 29/11/2026) */}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-md bg-[#eef4ff] px-2 py-0.5 text-xs font-bold tracking-wider text-marque-600 ring-1 ring-[#dbe7ff]">WORKSPACE</span>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-nuit">Bonjour{prenom ? ` ${prenom}` : ""}</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">Missions Trello synchronisées · Matching automatique actif</p>
      </div>

      {/* Chiffres clés */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tuile titre="Consultants enregistrés" valeur={consultants} lien="/consultants" Icone={IconePersonnes}
          badge={nouveauxSemaine ? <span className="pastille pastille-vert">+{nouveauxSemaine.toLocaleString("fr-FR")} cette sem.</span> : null} />
        <Tuile titre="CV analysés" valeur={cvs} lien={estAdmin ? "/parametres/cv" : "/consultants"} Icone={IconeTableau}
          badge={<span className="pastille pastille-info">Lus par l&apos;IA</span>} />
        <Tuile titre="Missions en cours (Trello)" valeur={missionsOuvertes} lien="/missions?vue=toutes" Icone={IconeMallette}
          badge={<span className={`pastille ${urgentes ? "bg-red-50 text-red-700 ring-red-200" : ""}`} title={`Date limite dans ${SEUIL_URGENCE_JOURS} jours ou moins`}>{urgentes ?? 0} urgente{(urgentes ?? 0) > 1 ? "s" : ""}</span>} />
        <Tuile titre="Dossiers ou CV à vérifier" valeur={alertes} lien="/alertes" Icone={IconeAlerte} attention={alertes > 0}
          badge={<span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">Traiter →</span>} />
      </div>

      {/* Ma journée (29/12/2026) : rappels du jour et ce qui attend dans le Suivi */}
      <Suspense fallback={<div className="squelette h-32" />}><MaJournee supabase={supabase} moi={utilisateur.id} /></Suspense>

      {/* Bilan du jour : tâches automatiques, échéances des secrets, consommation IA (administrateurs) */}
      {estAdmin && <Suspense fallback={<div className="squelette h-48" />}><BilanAdmin /></Suspense>}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        {/* Missions ouvertes et meilleurs profils */}
        <section className="xl:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-[-0.02em] text-nuit">Mes missions &amp; candidats notés</h2>
              <p className="text-sm text-slate-500">Profils de toute la base comparés par le sens à chaque fiche de poste, puis notés par l&apos;IA</p>
            </div>
            <Link href="/missions?vue=toutes" className="text-sm font-semibold text-marque-600 hover:underline">Voir aussi celles des autres →</Link>
          </div>
          <div className="mt-4 space-y-4">
            {(missions ?? []).map((m) => (
              <div key={m.id} className="carte p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[13px] font-extrabold text-red-600 ring-1 ring-red-100">{sigle(m.client)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/missions/${m.id}`} className="text-lg font-bold text-nuit hover:text-marque-600">{m.intitule}</Link>
                      {!m.responsable_id && <span className="pastille pastille-orange">À assigner</span>}
                    </div>
                    <div className="text-sm text-slate-500">Client : {m.client ?? "—"}</div>
                  </div>
                </div>
                {/* Calculés à part : le tableau de bord s'affiche sans attendre le classement. */}
                <Suspense fallback={<div className="mt-3 grid gap-2 sm:grid-cols-3">{[0, 1, 2].map((k) => <div key={k} className="squelette h-14" />)}</div>}>
                  <MeilleursProfils missionId={m.id} donnees={profilsDesMissions} />
                </Suspense>
              </div>
            ))}
            {!missions?.length && (
              <p className="carte p-6 text-sm text-slate-500">Aucune mission ouverte pour vous. Les missions arrivent depuis Trello.</p>
            )}
          </div>
        </section>

        <div className="space-y-6">
          {/* Nouvelles candidatures */}
          <section className="carte p-6">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[17px] font-bold text-nuit">Nouveaux profils · 7 derniers jours</h2>
              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{(nouveaux ?? []).length} reçus</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">Reçus par email, déposés dans SharePoint ou saisis à la main. Cliquez sur un profil pour ouvrir sa fiche.</p>
            <ul className="mt-3 divide-y divide-[#eef2ff] border-t border-[#eef2ff]">
              {(nouveaux ?? []).map((c) => (
                <li key={c.id}>
                  <Link href={`/consultants/${c.id}`} className="flex items-center gap-3 px-1 py-3 transition hover:bg-slate-50">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${couleurAvatar(c.id)}`}>
                      {`${c.prenom?.[0] ?? ""}${c.nom?.[0] ?? ""}`.replace("—", "").toUpperCase() || "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-nuit">{c.prenom} {c.nom}</div>
                      <div className="truncate text-xs text-slate-500">{c.intitule_poste ?? "—"}</div>
                    </div>
                    <span className="pastille">{c.source === "email" ? "email" : c.source === "sharepoint" ? "SharePoint" : c.source === "import_annexe" ? "import" : c.source === "api" ? "Collective" : "manuel"}</span>
                  </Link>
                </li>
              ))}
              {!nouveaux?.length && <li className="py-3 text-sm text-slate-500">Aucun nouveau profil cette semaine.</li>}
            </ul>
            <Link href="/consultants?vue=semaine" className="mt-3 block text-center text-sm font-semibold text-marque-600 hover:underline">Consulter tous les profils récents →</Link>
          </section>

          {/* Nouveaux profils ajoutés automatiquement à mes missions */}
          <Suspense fallback={null}><NouveauxPourMesMissions moi={utilisateur.id} /></Suspense>

          {/* Relances à faire */}
          <section className="carte p-6">
            <h2 className="font-semibold text-nuit">À relancer</h2>
            <p className="mt-0.5 text-xs text-slate-500">Consultants proposés, appelés ou envoyés au client sur vos missions, sans suite depuis plus de 7 jours.</p>
            <Suspense fallback={<div className="squelette mt-3 h-20" />}><RelancesAFaire moi={utilisateur.id} /></Suspense>
          </section>

          {/* Alertes à traiter */}
          <section className="carte p-6">
            <EnTete titre="À vérifier" lien="/alertes" libelle="Traiter" />
            <ul className="mt-3 space-y-1.5 text-sm">
              {[...parType.entries()].sort((a, b) => b[1] - a[1]).map(([type, n]) => (
                <li key={type} className="flex items-center justify-between">
                  <span className="text-slate-600">{LIBELLES_ALERTES[type] ?? type}</span>
                  <span className="pastille pastille-orange tabular-nums">{n.toLocaleString("fr-FR")}</span>
                </li>
              ))}
              {!parType.size && <li className="text-slate-500">Rien à vérifier.</li>}
            </ul>
          </section>
        </div>
      </div>

    </div>
  );
}

/** Les premiers profils et les suivis de toutes les missions affichées, en deux lectures (au lieu de deux par mission). */
async function chargerProfilsDesMissions(supabase: Awaited<ReturnType<typeof exigerUtilisateur>>["supabase"], ids: string[]) {
  const [premiers, { data: suivis }] = await Promise.all([
    premiersProfils(supabase, ids),
    ids.length ? supabase.from("propositions").select("mission_id, consultant_id").in("mission_id", ids) : Promise.resolve({ data: [] as { mission_id: string; consultant_id: string }[] }),
  ]);
  return { premiers, suivis: (suivis ?? []) as { mission_id: string; consultant_id: string }[] };
}

/** Les 3 meilleurs profils d'une mission ouverte (lus dans le classement rangé). */
async function MeilleursProfils({ missionId, donnees }: { missionId: string; donnees: ReturnType<typeof chargerProfilsDesMissions> }) {
  const { premiers, suivis } = await donnees;
  const classement = premiers.get(missionId) ?? [];
  const dejaSuivis = new Set(suivis.filter((p) => p.mission_id === missionId).map((p) => p.consultant_id));
  // Profils à appeler : très bien classés (80 et plus) et pas encore suivis sur cette mission.
  const pertinents = classement.filter(estPertinent);
  const aAppeler = pertinents.filter((c) => noteAffichee(c) >= 80 && !dejaSuivis.has(c.consultant_id)).length;
  const meilleurs = pertinents.slice(0, 3);
  return (
    <>
    {aAppeler > 0 && (
      <Link href={`/missions/${missionId}`} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#ecfdf3] px-4 py-1.5 text-sm font-semibold text-[#15803d] ring-1 ring-[#bbf7d0] hover:bg-[#dcfce7]">
        📞 {aAppeler} profil(s) à 80 et plus à appeler
      </Link>
    )}
    <div className="mt-4 grid gap-3 border-t border-[#eef2ff] pt-4 sm:grid-cols-3">
      {meilleurs.map((c) => (
        <Link key={c.consultant_id} href={`/consultants/${c.consultant_id}`}
          className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-[#e8edf7] transition hover:ring-marque-200">
          <Score valeur={noteAffichee(c)} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-nuit">{c.prenom} {c.nom}</div>
            <div className="truncate text-xs text-slate-500">{c.intitule_poste ?? "—"}</div>
            {(c.disponibilite || c.disponible_le) && <span className={`mt-1 inline-block max-w-full truncate rounded px-1.5 py-px text-[11px] font-semibold ${dispoImmediate(c) ? "bg-[#dcfce7] text-[#15803d]" : "bg-slate-100 text-slate-600"}`}>{texteDispo(c)}</span>}
          </div>
        </Link>
      ))}
      {!meilleurs.length && <p className="text-sm text-slate-500">Aucun profil classé pour l&apos;instant.</p>}
    </div>
    </>
  );
}

/** Nouveaux profils (CV reçus ou mis à jour) ajoutés automatiquement à mes missions ouvertes ces 7 derniers jours. */
async function NouveauxPourMesMissions({ moi }: { moi: string }) {
  const { supabase } = await exigerUtilisateur();
  const { data } = await supabase.from("propositions")
    .select("created_at, score, mission_id, consultant_id, consultants(prenom, nom, intitule_poste), missions!inner(intitule, responsable_id, statut)")
    .like("commentaire", "Ajouté automatiquement%").eq("statut", "propose").gte("created_at", depuisJours(7))
    .eq("missions.responsable_id", moi).eq("missions.statut", "ouverte").order("score", { ascending: false }).limit(6);
  if (!data?.length) return null;
  return (
    <section className="carte p-6 ring-1 ring-emerald-200">
      <h2 className="font-semibold text-nuit">Nouveaux profils pour vos missions</h2>
      <p className="mt-0.5 text-xs text-slate-500">CV reçus ces 7 derniers jours qui correspondent à une de vos missions ouvertes.</p>
      <ul className="mt-3 space-y-2 text-sm">
        {data.map((p) => {
          const c = p.consultants as unknown as { prenom: string; nom: string; intitule_poste: string | null } | null;
          const m = p.missions as unknown as { intitule: string } | null;
          return (
            <li key={`${p.mission_id}-${p.consultant_id}`}>
              <Link href={`/missions/${p.mission_id}`} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-slate-50">
                <Score valeur={Number(p.score ?? 0)} />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-nuit">{c?.prenom} {c?.nom}</div>
                  <div className="truncate text-xs text-slate-500">{m?.intitule}</div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const SUIVIS: Record<string, string> = { propose: "Proposé", appele: "Appelé", envoye_client: "Envoyé au client" };

/** Relances à faire : propositions sur mes missions restées sans suite depuis plus de 7 jours. */
async function RelancesAFaire({ moi }: { moi: string }) {
  const { supabase } = await exigerUtilisateur();
  const { data } = await supabase.from("propositions")
    .select("updated_at, statut, mission_id, consultant_id, consultants(prenom, nom), missions!inner(intitule, responsable_id, statut)")
    .in("statut", ["propose", "appele", "envoye_client"]).lt("updated_at", depuisJours(7))
    .eq("missions.responsable_id", moi).eq("missions.statut", "ouverte").order("updated_at").limit(8);
  return (
    <ul className="mt-3 space-y-2 text-sm">
      {(data ?? []).map((p) => {
        const c = p.consultants as unknown as { prenom: string; nom: string } | null;
        const m = p.missions as unknown as { intitule: string } | null;
        const jours = Math.floor((Date.parse(new Date().toISOString()) - Date.parse(p.updated_at)) / 86_400_000);
        return (
          <li key={`${p.mission_id}-${p.consultant_id}`}>
            <Link href={`/missions/${p.mission_id}`} className="flex items-center justify-between gap-3 rounded-xl p-1.5 transition hover:bg-slate-50">
              <div className="min-w-0">
                <div className="truncate font-semibold text-nuit">{c?.prenom} {c?.nom}</div>
                <div className="truncate text-xs text-slate-500">{m?.intitule} · {SUIVIS[p.statut]}</div>
              </div>
              <span className="pastille pastille-orange shrink-0">{jours} j</span>
            </Link>
          </li>
        );
      })}
      {!data?.length && <li className="text-slate-500">Rien à relancer : tout est à jour.</li>}
    </ul>
  );
}

/** Date d'il y a N jours (ISO). */
function depuisJours(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

function EnTete({ titre, lien, libelle }: { titre: string; lien: string; libelle: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-semibold text-nuit">{titre}</h2>
      <Link href={lien} className="text-sm font-medium text-marque-600 hover:underline">{libelle} →</Link>
    </div>
  );
}

function Score({ valeur }: { valeur: number }) {
  const couleur = valeur >= 85 ? "bg-emerald-500 text-white" : valeur >= 75 ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : valeur >= 50 ? "bg-marque-50 text-marque-700 ring-1 ring-marque-100" : "bg-slate-100 text-slate-600";
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold tabular-nums ${couleur}`}>{Math.round(valeur)}</span>;
}

/** Sigle du client pour le carré de la mission (« SFR France » → « SFR »). */
function sigle(client: string | null): string {
  const mots = (client ?? "").trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return "—";
  return mots[0].length <= 5 ? mots[0].toUpperCase() : mots.slice(0, 3).map((m) => m[0]).join("").toUpperCase();
}

/** Couleur d'avatar stable par fiche. */
function couleurAvatar(id: string): string {
  const c = ["bg-[#1e3a8a]", "bg-[#312e81]", "bg-[#134e4a]", "bg-[#0f172a]", "bg-[#14532d]", "bg-[#164e63]"];
  let h = 0; for (const x of id) h = (h * 31 + x.charCodeAt(0)) >>> 0;
  return c[h % c.length];
}

const dispoImmediate = (c: { disponibilite: string | null; disponible_le: string | null }) =>
  /imm[ée]diat|asap|^\s*disponible\s*$/i.test(c.disponibilite ?? "") || (!!c.disponible_le && c.disponible_le <= new Date().toISOString().slice(0, 10));
const texteDispo = (c: { disponibilite: string | null; disponible_le: string | null }) =>
  dispoImmediate(c) ? "Dispo immédiate" : c.disponible_le ? `Dispo le ${new Date(`${c.disponible_le}T12:00:00`).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : String(c.disponibilite);

function Tuile({ titre, valeur, lien, Icone, attention, badge }: {
  titre: string; valeur: number; lien: string; Icone: (p: { className?: string }) => React.ReactNode; attention?: boolean; badge?: React.ReactNode;
}) {
  return (
    <Link href={lien} className={`carte-interactive flex flex-col p-5 ${attention ? "!border-amber-200 bg-gradient-to-br from-[#fffbeb] to-white" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${attention ? "bg-amber-100 text-amber-600" : "bg-[#eef4ff] text-marque-600"}`}>
          <Icone className="h-6 w-6" />
        </span>
        {badge}
      </div>
      <div className={`mt-5 text-[2rem] font-extrabold leading-none tracking-tight tabular-nums ${attention ? "text-amber-800" : "text-nuit"}`}>{valeur.toLocaleString("fr-FR")}</div>
      <div className={`mt-2 text-sm ${attention ? "text-amber-700" : "text-slate-500"}`}>{titre}</div>
    </Link>
  );
}

