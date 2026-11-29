"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconeRecherche } from "./icones";

interface Resultats {
  consultants: { id: string; prenom: string; nom: string; trigramme: string | null; intitule_poste: string | null }[];
  missions: { id: string; intitule: string; client: string | null }[];
}

/**
 * Recherche rapide (⌘K ou Ctrl+K, corrigée le 30/11/2026) : en tapant, les consultants (nom, prénom, trigramme, email,
 * téléphone) et les missions trouvés s'affichent ; un clic ouvre la fiche ou la mission. Entrée ouvre le premier
 * consultant, sinon la recherche par compétences. La case se vide après chaque ouverture.
 */
export default function RechercheRapide() {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [texte, setTexte] = useState("");
  const [res, setRes] = useState<(Resultats & { q: string }) | null>(null);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); champ.current?.focus(); setOuvert(true); }
      if (e.key === "Escape") setOuvert(false);
    };
    const clic = (e: MouseEvent) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false); };
    document.addEventListener("keydown", touche);
    document.addEventListener("mousedown", clic);
    return () => { document.removeEventListener("keydown", touche); document.removeEventListener("mousedown", clic); };
  }, []);

  // Résultats demandés une fois la frappe terminée (un quart de seconde).
  useEffect(() => {
    const q = texte.trim();
    if (q.length < 2) return;
    const arret = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/recherche-rapide?q=${encodeURIComponent(q)}`, { signal: arret.signal })
        .then((r) => (r.ok ? r.json() : null)).then((d: Resultats | null) => d && setRes({ ...d, q })).catch(() => undefined);
    }, 250);
    return () => { clearTimeout(t); arret.abort(); };
  }, [texte]);

  function aller(url: string) {
    setTexte(""); setRes(null); setOuvert(false); champ.current?.blur();
    router.push(url);
  }
  const q = texte.trim();
  const visibles = q.length >= 2 && res?.q === q ? res : null;

  return (
    <div ref={boite} className="relative w-full max-w-md">
      <form className="flex items-center gap-2 rounded-xl bg-[#f1f4fb] px-3.5 py-2 ring-1 ring-[#e2e8f0] focus-within:ring-2 focus-within:ring-marque-300" autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!q) return;
          // Entrée tapée avant l'arrivée des résultats : ils sont demandés tout de suite, puis le premier consultant est ouvert.
          let r: Resultats | null = visibles;
          if (!r) r = await fetch(`/api/recherche-rapide?q=${encodeURIComponent(q)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
          const premier = r?.consultants[0];
          aller(premier ? `/consultants/${premier.id}` : `/recherche?q=${encodeURIComponent(q)}`);
        }}>
        <IconeRecherche className="h-4 w-4 shrink-0 text-slate-400" />
        <input ref={champ} value={texte} onChange={(e) => { setTexte(e.target.value); setOuvert(true); }} onFocus={() => setOuvert(true)}
          placeholder="Nom d'un consultant, mission ou compétence" autoComplete="off" name="recherche-rapide-ats"
          className="min-w-0 flex-1 bg-transparent text-sm text-nuit outline-none placeholder:text-slate-400" aria-label="Recherche rapide" />
        <kbd className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-[#e2e8f0]">⌘K</kbd>
      </form>
      {ouvert && q.length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl bg-white text-sm shadow-xl ring-1 ring-[#e2e8f0]">
          {!visibles && <p className="px-4 py-3 text-slate-500">Recherche…</p>}
          {visibles && visibles.consultants.length > 0 && (
            <div className="py-1.5">
              <div className="px-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Consultants</div>
              {visibles.consultants.map((c) => (
                <button key={c.id} type="button" onClick={() => aller(`/consultants/${c.id}`)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-[#f5f8ff]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef4ff] font-mono text-xs font-bold text-marque-700">{`${c.prenom?.[0] ?? ""}${c.nom?.[0] ?? ""}`.toUpperCase()}</span>
                  <span className="min-w-0"><span className="block truncate font-semibold text-nuit">{c.prenom} {c.nom} <span className="font-mono text-xs font-normal text-slate-400">{c.trigramme}</span></span>
                    <span className="block truncate text-xs text-slate-500">{c.intitule_poste ?? "Poste non renseigné"}</span></span>
                </button>
              ))}
            </div>
          )}
          {visibles && visibles.missions.length > 0 && (
            <div className="border-t border-[#eef2ff] py-1.5">
              <div className="px-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Missions</div>
              {visibles.missions.map((m) => (
                <button key={m.id} type="button" onClick={() => aller(`/missions/${m.id}`)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-[#f5f8ff]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fef3c7] text-xs text-[#b45309]">▤</span>
                  <span className="min-w-0 truncate"><span className="font-semibold text-nuit">{m.intitule}</span>{m.client ? <span className="text-slate-500"> · {m.client}</span> : null}</span>
                </button>
              ))}
            </div>
          )}
          {visibles && !visibles.consultants.length && !visibles.missions.length && <p className="px-4 py-2.5 text-slate-500">Aucun consultant ni mission à ce nom.</p>}
          <button type="button" onClick={() => aller(`/recherche?q=${encodeURIComponent(q)}`)} className="flex w-full items-center gap-2 border-t border-[#eef2ff] px-4 py-2.5 text-left font-semibold text-marque-600 hover:bg-[#f5f8ff]">
            ✦ Rechercher « {q} » par compétences
          </button>
        </div>
      )}
    </div>
  );
}
