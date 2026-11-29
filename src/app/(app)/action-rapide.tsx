"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconePersonnes } from "./icones";

/** Bouton « Action rapide » (maquettes du 29/11/2026) : raccourcis vers les actions courantes de l'outil. */
export default function ActionRapide() {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false); };
    document.addEventListener("mousedown", clic);
    return () => document.removeEventListener("mousedown", clic);
  }, [ouvert]);
  const lien = "block rounded-lg px-3 py-2 text-sm text-nuit hover:bg-slate-50";
  return (
    <div ref={boite} className="relative">
      <button type="button" onClick={() => setOuvert(!ouvert)} className="bouton-primaire py-2" aria-expanded={ouvert}>
        <IconePersonnes className="h-4 w-4" /> Action rapide
      </button>
      {ouvert && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-[#e2e8f0]" onClick={() => setOuvert(false)}>
          <Link href="/consultants/nouveau" className={lien}>＋ Nouveau consultant</Link>
          <Link href="/recherche" className={lien}>🔍 Rechercher un profil</Link>
          <Link href="/missions" className={lien}>💼 Voir les missions</Link>
          <Link href="/alertes" className={lien}>⚠️ Cas à vérifier</Link>
        </div>
      )}
    </div>
  );
}
