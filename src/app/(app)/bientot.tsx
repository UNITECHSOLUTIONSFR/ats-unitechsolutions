"use client";

import { useState } from "react";

/**
 * Élément de la refonte « prévu, pas encore actif » (décision du 29/11/2026) : visible, grisé, étiquette « Bientôt » ;
 * un clic affiche « Fonction prévue, pas encore active ». La liste de ces éléments est dans docs/plus-tard-refonte/.
 */
export function BoutonBientot({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const [message, setMessage] = useState(false);
  return (
    <span className="relative inline-flex">
      <button type="button" onClick={() => { setMessage(true); setTimeout(() => setMessage(false), 2500); }}
        className={`${className} bientot inline-flex items-center gap-1.5`} title="Fonction prévue, pas encore active">
        {children}<span className="rounded bg-slate-200/80 px-1 text-[10px] font-semibold text-slate-600">Bientôt</span>
      </button>
      {message && <span role="status" className="absolute right-0 top-full z-50 mt-1 whitespace-nowrap rounded-lg bg-nuit px-2.5 py-1.5 text-xs font-medium text-white shadow-lg">Fonction prévue, pas encore active</span>}
    </span>
  );
}
