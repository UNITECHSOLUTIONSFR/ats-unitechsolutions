"use client";

import { useState, useTransition } from "react";
import { fixerDateLimite } from "@/lib/missions/actions";
import { etiquetteLimite } from "@/lib/missions/urgence";

/** Date limite de la mission ; si Trello ne la donne pas, l'équipe la saisit ici (règle du 29/11/2026). */
export function DateLimite({ missionId, valeur }: { missionId: string; valeur: string | null }) {
  const [actuelle, setActuelle] = useState(valeur);
  const [saisie, setSaisie] = useState("");
  const [modifier, setModifier] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [maintenant] = useState(() => Date.now());
  const e = etiquetteLimite(actuelle, maintenant);
  if (e && !modifier) {
    return (
      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${e.classes}`}>
        ⏳ {e.texte}
        <button type="button" onClick={() => setModifier(true)} className="text-xs font-semibold underline opacity-70 hover:opacity-100">modifier</button>
      </span>
    );
  }
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); if (saisie) demarrer(async () => { const r = await fixerDateLimite(missionId, saisie); if (r.ok) { setActuelle(saisie); setModifier(false); } }); }}
      className="flex flex-wrap items-center gap-2 rounded-xl bg-[#fef3c7] px-3 py-2 text-sm ring-1 ring-[#fde68a]">
      <span className="font-semibold text-nuit">Date limite pour positionner quelqu&apos;un ?</span>
      <input type="date" value={saisie} onChange={(ev) => setSaisie(ev.target.value)} className="champ py-1" required />
      <button disabled={enCours || !saisie} className="bouton-primaire py-1 text-xs">{enCours ? "…" : "Enregistrer"}</button>
      {modifier && <button type="button" onClick={() => setModifier(false)} className="text-xs text-slate-500 hover:underline">annuler</button>}
    </form>
  );
}
