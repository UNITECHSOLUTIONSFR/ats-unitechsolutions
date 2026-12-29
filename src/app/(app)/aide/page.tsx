import Link from "next/link";
import { GuidePasAPas } from "./guide";
import { BoutonImprimer } from "../statistiques/imprimer";

const sansAccents = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Texte cherchable d'un élément (titre, texte simple ou JSX, étiquettes). */
function texteDe(n: React.ReactNode): string {
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(texteDe).join(" ");
  if (n && typeof n === "object" && "props" in n) return texteDe((n as { props: { children?: React.ReactNode } }).props.children);
  return "";
}

/** Guide de démarrage en une page, pour l'équipe recrutement (maquette du 29/11/2026, textes fidèles à l'outil réel). */
export default async function Aide({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const etapes = [
    { titre: "Trouver un consultant", texte: <>Écran Consultants : tapez un nom, une compétence, une ville ou un numéro dans la recherche (ex. <code className="rounded bg-[#eef4ff] px-1 font-mono text-[13px] text-marque-700">java paris</code>). Les filtres rapides trient par disponibilité, TJM ou statut. Cliquez sur une ligne pour ouvrir la fiche.</>, tags: ["Filtres rapides", "Prénom / Nom", "Disponibilité"] },
    { titre: "Lire et contacter", texte: "La fiche montre en un coup d'œil : téléphone, email, CV Word et PDF anonymisé (SharePoint), disponibilité, compétences et missions. Les boutons du haut appellent, écrivent ou ouvrent WhatsApp.", tags: ["CV SharePoint", "WhatsApp", "Email"] },
    { titre: "Mettre à jour", texte: "Double-cliquez sur une cellule du tableau pour la modifier, comme dans Excel. Cochez plusieurs lignes pour modifier une colonne d'un coup ou copier les emails. Tout est enregistré, historisé, et recopié dans l'Excel la nuit.", tags: ["Modification en direct", "Actions groupées", "Historique"] },
    { titre: "Répondre à un besoin client", texte: <>Les missions arrivent de Trello (colonne « Missions en cours »), lues toutes les heures. L&apos;IA lit la fiche de poste et note les profils les plus proches sur 100, avec ses raisons. <b className="text-nuit">Le score est une aide, jamais une décision.</b></>, tags: ["Trello", "Note sur 100 expliquée"] },
    { titre: "Suivre une proposition", texte: "Sur la mission ou depuis la fiche (« Proposer »), faites avancer chaque consultant : proposé → appelé → envoyé au client → retenu ou refusé. La vue Kanban déplace aussi la carte dans Trello.", tags: ["Kanban", "Suivi par mission"] },
    { titre: "Candidatures reçues", texte: <>Les CV envoyés à <code className="rounded bg-[#eef4ff] px-1 font-mono text-[13px] text-marque-700">recrutement@</code> sont lus automatiquement : la fiche est créée ou complétée et apparaît en haut du tableau. Les CV scannés (images) ne sont pas lus : ils sont signalés.</>, tags: ["Lecture automatique", "Anti-doublons"] },
    { titre: "Ne rien oublier", texte: "Sur la fiche, bloc « Suivi » : « À rappeler le… » avec un motif, pour vous ou pour un collègue. Vos rappels du jour et en retard s'affichent sur l'accueil (« Ma journée ») et dans Suivi → Rappels ; « ✓ Fait » les range. Dans « Notes et contacts », choisissez Appel, Email, Rendez-vous ou Note : la date du dernier contact se met à jour.", tags: ["Rappels", "Ma journée", "Journal des contacts"] },
    { titre: "Ce qu'il y a à faire", texte: "Écran Suivi, sans IA : disponibilités qui se libèrent sous 15 ou 30 jours et celles à vérifier (plus de 3 mois), avec « ✓ Dispo confirmée » ; consultants pas contactés depuis N mois ; profils envoyés au client sans réponse, les plus anciens d'abord ; missions ouvertes sans aucun profil envoyé ; dossiers incomplets (CV, coordonnées, disponibilité, TJM) ; doublons probables de toute la base (même nom, email ou téléphone).", tags: ["Suivi", "Relances", "Doublons", "Dossiers incomplets"] },
    { titre: "Garder ses profils sous la main", texte: "Écran Viviers : créez vos listes (« Java dispo Paris »…), partagées avec l'équipe. Depuis la fiche, « Ajouter au vivier » choisit une liste ou en crée une. Retirer un consultant ou supprimer un vivier ne touche jamais la fiche.", tags: ["Viviers", "Listes partagées"] },
  ];
  // Recherche dans l'aide : chaque mot tapé doit se trouver dans la carte (titre, texte ou étiquettes), sans tenir compte des accents.
  const mots = sansAccents(q).split(/\s+/).filter(Boolean);
  const visibles = etapes.map((e, i) => ({ e, i })).filter(({ e }) => { const t = sansAccents(`${e.titre} ${texteDe(e.texte)} ${e.tags.join(" ")}`); return mots.every((m) => t.includes(m)); });
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#eef4ff] px-2.5 py-1 text-xs font-semibold text-marque-700">🎓 Guide de l&apos;équipe recrutement</span>
          <h1 className="mt-2 text-[2rem] font-bold leading-tight tracking-[-0.03em] text-nuit">Démarrer en 5 minutes</h1>
          <p className="mt-1 max-w-xl text-sm text-slate-500">Tout ce qu&apos;il faut savoir pour trouver, qualifier et proposer des consultants au quotidien.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form className="relative print:hidden" action="/aide">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
            <input name="q" defaultValue={q} placeholder="Rechercher dans l'aide…" className="champ w-64 py-2.5 pl-9" />
          </form>
          <span className="print:hidden"><BoutonImprimer libelle="⤓ Aide PDF" secondaire /></span>
        </div>
      </div>

      <div className="carte flex flex-wrap items-center gap-4 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-marque-600 text-lg text-white">➜</span>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-nuit">Le parcours type</div>
          <div className="text-xs text-slate-500">De la mission Trello au profil retenu par le client</div>
        </div>
        <ol className="flex flex-wrap items-center gap-2 text-xs">
          {["Mission Trello", "Profils notés", "Appel", "Envoi au client"].map((e, i) => (
            <li key={e} className="flex items-center gap-2">
              {i > 0 && <span className="text-slate-300">›</span>}
              <span className="rounded-md bg-[#eef4ff] px-2.5 py-1 font-mono text-marque-700">0{i + 1} {e}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {q && !visibles.length && <p className="carte p-6 text-sm text-slate-500 sm:col-span-2">Rien ne correspond à « {q} ». <Link href="/aide" className="lien">Voir toute l&apos;aide</Link></p>}
        {visibles.map(({ e, i }) => (
          <section key={e.titre} className="carte flex flex-col p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-nuit text-sm font-bold text-white">{i + 1}</span>
              <h2 className="text-lg font-bold text-nuit">{e.titre}</h2>
            </div>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600 sm:pl-12">{e.texte}</p>
            <div className="mt-4 flex flex-wrap gap-1.5 sm:pl-12">
              {e.tags.map((t) => <span key={t} className="rounded-md bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-100">{t}</span>)}
            </div>
          </section>
        ))}
      </div>

      <section className="carte p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-nuit">💡 Bon à savoir</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-slate-100">
            <div className="flex items-center gap-2 font-semibold text-nuit"><span className="h-2 w-2 rounded-full bg-amber-500" />Disponibilités de plus de 3 mois</div>
            <p className="mt-1 text-slate-600">Signalées « à vérifier » : pensez à les mettre à jour après chaque échange.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-slate-100">
            <div className="flex items-center gap-2 font-semibold text-nuit"><span className="h-2 w-2 rounded-full bg-red-500" />Cas douteux</div>
            <p className="mt-1 text-slate-600">Doublons possibles, téléphones à vérifier, conflits avec l&apos;Excel : regroupés dans <Link href="/alertes" className="lien">Cas à vérifier</Link>.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-slate-100">
            <div className="flex items-center gap-2 font-semibold text-nuit"><span className="h-2 w-2 rounded-full bg-marque-600" />Raccourci clavier</div>
            <p className="mt-1 text-slate-600">Pressez <kbd className="rounded bg-white px-1 font-mono text-xs ring-1 ring-slate-200">⌘K</kbd> ou <kbd className="rounded bg-white px-1 font-mono text-xs ring-1 ring-slate-200">Ctrl+K</kbd> n&apos;importe où pour chercher un profil.</p>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">Les données des candidats sont personnelles : ne les exportez et ne les partagez que pour le besoin d&apos;une mission.</p>
      </section>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#f5f8ff] px-5 py-4 ring-1 ring-[#dbe7ff]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-marque-600 ring-1 ring-[#dbe7ff]">?</span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold text-nuit">Une question sur une note, une mission ou une connexion ?</div>
          <div className="text-slate-600">Contactez l&apos;administratrice de l&apos;outil.</div>
        </div>
        <GuidePasAPas />
      </div>
    </div>
  );
}
