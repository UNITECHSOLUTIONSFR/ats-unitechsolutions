"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Étapes du guide pas à pas (textes fidèles à l'outil réel ; chaque étape mène à son écran). */
const ETAPES: { titre: string; texte: string; ecran: string; lien: string }[] = [
  { titre: "Le tableau de bord", texte: "En arrivant : vos missions ouvertes et urgentes (date limite dans 2 jours ou moins), les nouveaux profils des 7 derniers jours, les dossiers à vérifier. Cliquez sur une tuile pour voir la liste.", ecran: "Accueil", lien: "/" },
  { titre: "Trouver un consultant", texte: "Écran Consultants : tapez un nom, une ville ou un numéro dans la recherche. Les filtres rapides trient par disponibilité (sous 15 ou 30 jours) ou TJM. Cliquez sur une ligne pour ouvrir la fiche.", ecran: "Consultants", lien: "/consultants" },
  { titre: "Mettre à jour une fiche", texte: "Double-cliquez sur une cellule du tableau pour la modifier, comme dans Excel, ou modifiez la fiche puis « Enregistrer » : un message confirme l'enregistrement. Une case laissée vide n'efface jamais une information existante. Tout est recopié dans l'Excel la nuit.", ecran: "Consultants", lien: "/consultants" },
  { titre: "Chercher dans les CV", texte: "Écran Recherche : décrivez le profil en une phrase (« développeur Java senior à Paris, dispo sous 1 mois »). L'outil lit les CV et classe les profils ; les filtres à gauche affinent (disponibilité, expérience, type de contrat, TJM…).", ecran: "Recherche", lien: "/recherche" },
  { titre: "Répondre à une mission", texte: "Les missions viennent de Trello. Seules « Missions en cours » et les colonnes Sourcing (Anaëlle, Amadou, M. Cissé) sont lues par l'IA, qui note les profils sur 100 avec ses raisons. Le score est une aide, jamais une décision.", ecran: "Missions", lien: "/missions" },
  { titre: "Suivre une proposition", texte: "Sur la mission, faites avancer chaque consultant : proposé → appelé → envoyé au client → retenu ou refusé. Dans la vue Kanban, glisser une carte la déplace aussi dans Trello (bouton Annuler pendant 10 secondes).", ecran: "Kanban", lien: "/missions/kanban" },
  { titre: "Les cas à vérifier", texte: "Doublons possibles, téléphones douteux, CV à rattacher, conflits avec l'Excel : tout est regroupé ici, à traiter en un clic.", ecran: "Cas à vérifier", lien: "/alertes" },
  { titre: "Le raccourci ⌘K", texte: "Depuis n'importe quel écran, ⌘K (ou Ctrl+K) ouvre la recherche rapide : tapez un nom de consultant ou de mission, puis Entrée pour ouvrir le premier résultat.", ecran: "Partout", lien: "" },
];

/** Bouton « Revoir le guide pas à pas » de l'Aide : visite des écrans, étape par étape (flèches du clavier, Échap pour fermer). */
export function GuidePasAPas() {
  const [etape, setEtape] = useState<number | null>(null);
  const ouvert = etape !== null;
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEtape(null);
      if (e.key === "ArrowRight") setEtape((i) => (i === null ? i : Math.min(ETAPES.length - 1, i + 1)));
      if (e.key === "ArrowLeft") setEtape((i) => (i === null ? i : Math.max(0, i - 1)));
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);
  const e = ouvert ? ETAPES[etape] : null;
  return (
    <>
      <button type="button" className="bouton-secondaire" onClick={() => setEtape(0)}>Revoir le guide pas à pas</button>
      {e && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-nuit/50 p-4 print:hidden" onClick={() => setEtape(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="guide-titre" className="carte w-full max-w-lg p-6 shadow-2xl" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="rounded-md bg-[#eef4ff] px-2 py-0.5 font-semibold text-marque-700">Étape {etape! + 1} sur {ETAPES.length} · {e.ecran}</span>
              <button type="button" onClick={() => setEtape(null)} className="text-lg leading-none text-slate-400 hover:text-nuit" aria-label="Fermer le guide">×</button>
            </div>
            <h2 id="guide-titre" className="mt-3 text-xl font-bold text-nuit">{e.titre}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{e.texte}</p>
            <div className="mt-4 flex gap-1" aria-hidden>
              {ETAPES.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= etape! ? "bg-marque-600" : "bg-slate-200"}`} />)}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              {e.lien ? <Link href={e.lien} onClick={() => setEtape(null)} className="lien text-sm">Ouvrir l&apos;écran {e.ecran} →</Link> : <span />}
              <div className="flex gap-2">
                <button type="button" className="bouton-secondaire" disabled={etape === 0} onClick={() => setEtape(etape! - 1)}>Précédent</button>
                {etape! < ETAPES.length - 1
                  ? <button type="button" className="bouton-primaire" onClick={() => setEtape(etape! + 1)}>Suivant</button>
                  : <button type="button" className="bouton-primaire" onClick={() => setEtape(null)}>Terminer</button>}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
