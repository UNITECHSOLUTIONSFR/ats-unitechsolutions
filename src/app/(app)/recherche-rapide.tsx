"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconeRecherche } from "./icones";

/**
 * Recherche rapide (⌘K ou Ctrl+K, 29/11/2026) : depuis n'importe quel écran, un nom, une mission ou une compétence ouvre
 * l'écran Recherche avec ces mots (même moteur que l'écran Recherche).
 */
export default function RechercheRapide() {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [texte, setTexte] = useState("");
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); champ.current?.focus(); }
    };
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, []);
  return (
    <form className="flex w-full max-w-md items-center gap-2 rounded-xl bg-[#f1f4fb] px-3.5 py-2 ring-1 ring-[#e2e8f0] focus-within:ring-2 focus-within:ring-marque-300"
      onSubmit={(e) => { e.preventDefault(); if (texte.trim()) router.push(`/recherche?q=${encodeURIComponent(texte.trim())}`); }}>
      <IconeRecherche className="h-4 w-4 shrink-0 text-slate-400" />
      <input ref={champ} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Recherche rapide de profil, mission ou compétence"
        className="min-w-0 flex-1 bg-transparent text-sm text-nuit outline-none placeholder:text-slate-400" aria-label="Recherche rapide" />
      <kbd className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-[#e2e8f0]">⌘K</kbd>
    </form>
  );
}
