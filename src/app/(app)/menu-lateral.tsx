"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconeAccueil, IconeEnveloppe, IconeGraphique, IconeFiche, IconeMallette, IconePersonnes, IconeRecherche, IconeReglages, IconeSortie, IconeSuivi, IconeVivier } from "./icones";

/** Onglets du bas sur téléphone : l'essentiel en déplacement (le reste est dans « Menu »). */
const ONGLETS_MOBILE = [
  { href: "/", libelle: "Accueil", Icone: IconeAccueil },
  { href: "/recherche", libelle: "Recherche", Icone: IconeRecherche },
  { href: "/missions", libelle: "Missions", Icone: IconeMallette },
  { href: "/consultants", libelle: "Consultants", Icone: IconePersonnes },
];

const LIENS = [
  { href: "/", libelle: "Tableau de bord", Icone: IconeAccueil },
  { href: "/recherche", libelle: "Recherche", Icone: IconeRecherche },
  { href: "/consultants", libelle: "Consultants", Icone: IconePersonnes },
  { href: "/missions", libelle: "Missions", Icone: IconeMallette },
  { href: "/suivi", libelle: "Suivi", Icone: IconeSuivi },
  { href: "/viviers", libelle: "Viviers", Icone: IconeVivier },
];

export default function MenuLateral({ nom, email, estAdmin, compteurs }: { nom: string; email: string; estAdmin: boolean; compteurs?: Record<string, string> }) {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const liens = [
    ...LIENS,
    ...(estAdmin ? [{ href: "/emails", libelle: "Emails", Icone: IconeEnveloppe }] : []),
    { href: "/statistiques", libelle: "Statistiques", Icone: IconeGraphique },
  ];
  // Après le trait de séparation (maquettes du 29/11/2026).
  const liensBas = [
    { href: "/aide", libelle: "Aide", Icone: IconeFiche },
    ...(estAdmin ? [{ href: "/parametres", libelle: "Paramètres", Icone: IconeReglages }] : []),
  ];
  const actif = (href: string) => (href === "/" ? chemin === "/" : chemin.startsWith(href));
  const initiales = nom.split(/[\s.@]+/).filter(Boolean).slice(0, 2).map((m) => m[0]!.toUpperCase()).join("");

  return (
    <>
      {/* Barre du haut sur téléphone (sous l'encoche) */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-barre print:!hidden px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-white lg:hidden">
        <Link href="/" onClick={() => setOuvert(false)}><Logo /></Link>
        <Link href="/recherche" onClick={() => setOuvert(false)} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-nuit shadow">Rechercher</Link>
      </div>

      {/* Barre d'onglets en bas sur téléphone, comme une application */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 [&>*]:min-w-0 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigation principale">
        {ONGLETS_MOBILE.map(({ href, libelle, Icone }) => (
          <Link key={href} href={href} onClick={() => setOuvert(false)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${!ouvert && actif(href) ? "text-marque-600" : "text-slate-500"}`}>
            <Icone className="h-5 w-5" /><span className="max-w-full truncate px-0.5 text-[10px] min-[360px]:text-[11px]">{libelle}</span>
          </Link>
        ))}
        <button onClick={() => setOuvert(!ouvert)} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${ouvert ? "text-marque-600" : "text-slate-500"}`}>
          <span className="text-lg leading-5" aria-hidden>{ouvert ? "✕" : "☰"}</span><span className="text-[10px] min-[360px]:text-[11px]">{ouvert ? "Fermer" : "Menu"}</span>
        </button>
      </nav>

      <aside className={`print:!hidden ${ouvert ? "fixed inset-0 z-30 flex overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]" : "hidden"} w-full flex-col lg:static lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-visible`}>
        {/* Barre latérale bleu nuit (charte du 29/11/2026) : élément actif en bleu primaire. */}
        <div className="flex flex-1 flex-col bg-barre text-white">
          <div className="hidden border-b border-white/10 px-5 py-5 lg:block"><Logo /></div>
          <nav className="flex-1 space-y-1 px-3 py-4">
            {liens.map((l) => <LienMenu key={l.href} {...l} actif={actif(l.href)} compteur={compteurs?.[l.href]} onClick={() => setOuvert(false)} />)}
            <div className="!my-4 mx-2 border-t border-white/10" />
            {liensBas.map((l) => <LienMenu key={l.href} {...l} actif={actif(l.href)} onClick={() => setOuvert(false)} />)}
          </nav>
          <div className="m-3 flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-marque-600 text-sm font-bold text-white">
              {initiales || "?"}
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-barre" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{nom}</div>
              <div className="truncate text-xs text-white/55">{estAdmin ? "Administrateur" : "Recruteur"} · <Link href="/mot-de-passe" onClick={() => setOuvert(false)} className="underline-offset-2 hover:text-white hover:underline">mot de passe</Link></div>
            </div>
            <form action="/auth/deconnexion" method="post">
              <button title={`Se déconnecter (${email})`} className="rounded-lg p-1.5 text-white/55 hover:bg-white/10 hover:text-white">
                <IconeSortie className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}

function LienMenu({ href, libelle, Icone, actif, compteur, onClick }: { href: string; libelle: string; Icone: (p: { className?: string }) => React.ReactNode; actif: boolean; compteur?: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick}
      className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition lg:text-sm ${actif ? "bg-marque-600 text-white shadow-[0_8px_20px_-10px_rgba(13,92,255,0.9)]" : "text-white/70 hover:bg-white/[0.06] hover:text-white"}`}>
      <Icone className={`h-[18px] w-[18px] ${actif ? "text-white" : "text-white/50 group-hover:text-white"}`} />
      <span className="flex-1">{libelle}</span>
      {compteur && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${actif ? "bg-white/20 text-white" : "bg-white/10 text-white/80"}`}>{compteur}</span>}
    </Link>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- petit logo statique */}
      <img src="/logo-unitech-symbole.png" alt="" className="h-10 w-10 rounded-xl bg-white object-contain p-1.5 shadow-md" />
      <div className="leading-tight">
        <div className="flex items-center gap-1.5 text-[17px] font-bold tracking-tight text-white">UNITECH <span className="rounded-md bg-marque-600/30 px-1.5 py-px text-[10px] font-bold tracking-wide text-white ring-1 ring-marque-400/60">ATS</span></div>
        <div className="text-[12px] text-white/60">Recrutement &amp; Matching</div>
      </div>
    </div>
  );
}
