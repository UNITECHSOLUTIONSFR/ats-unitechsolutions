"use client";

import { useState, useTransition } from "react";
import { fixerTypeContrat } from "@/lib/consultants/actions";
import { libelleContrat, TYPES_CONTRAT } from "@/lib/consultants/type-contrat";

/**
 * Type de contrat sur la fiche : s'il manque, la fiche le demande (règle du 29/11/2026) ; sinon il s'affiche,
 * modifiable d'un clic.
 */
export function TypeContrat({ consultantId, valeur }: { consultantId: string; valeur: string | null }) {
  const [actuel, setActuel] = useState(valeur);
  const [modifier, setModifier] = useState(false);
  const [enCours, demarrer] = useTransition();
  const choisir = (v: string) => demarrer(async () => { const r = await fixerTypeContrat(consultantId, v); if (r.ok) { setActuel(v); setModifier(false); } });
  if (actuel && !modifier) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        Type de contrat : <span className="pastille pastille-info">{libelleContrat(actuel)}</span>
        <button type="button" onClick={() => setModifier(true)} className="text-xs font-semibold text-marque-600 hover:underline">Modifier</button>
      </p>
    );
  }
  return (
    <div className={`rounded-xl px-4 py-3 text-sm ring-1 ${actuel ? "bg-white ring-slate-200" : "bg-[#fef3c7] ring-[#fde68a]"}`}>
      <div className="font-semibold text-nuit">{actuel ? "Type de contrat" : "Type de contrat à renseigner"}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {TYPES_CONTRAT.map(([k, l]) => (
          <button key={k} type="button" disabled={enCours} onClick={() => choisir(k)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 transition ${actuel === k ? "bg-marque-600 text-white ring-marque-600" : "bg-white text-slate-700 ring-slate-200 hover:ring-marque-300"}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}
