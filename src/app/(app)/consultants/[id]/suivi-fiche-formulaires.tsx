"use client";

import { useEnvoi } from "@/app/(app)/use-envoi";
import { ajouterRappel, supprimerRappel, terminerRappel } from "@/lib/rappels/actions";
import { ajouterAuVivier, retirerDuVivier } from "@/lib/viviers/actions";
import { confirmerDisponibilite } from "@/lib/suivi/actions";

export function FormulaireRappel({ consultantId, moi, equipe, aujourdhui }: { consultantId: string; moi: string; equipe: { id: string; nom: string }[]; aujourdhui: string }) {
  const { envoi, message, envoyer, formulaire } = useEnvoi();
  return (
    <form ref={formulaire} action={envoyer(ajouterRappel, { vider: true })} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="consultant_id" value={consultantId} />
      <label className="block"><span className="text-xs text-slate-500">À rappeler le</span><input type="date" name="le" required min={aujourdhui} defaultValue={aujourdhui} className="champ block" /></label>
      <label className="block min-w-40 flex-1"><span className="text-xs text-slate-500">Motif</span><input name="motif" maxLength={300} placeholder="ex. confirmer la dispo de mars" className="champ block w-full" /></label>
      <label className="block"><span className="text-xs text-slate-500">Pour</span>
        <select name="pour" defaultValue={moi} className="champ block">{equipe.map((u) => <option key={u.id} value={u.id}>{u.id === moi ? "Moi" : u.nom}</option>)}</select>
      </label>
      <button disabled={envoi} className="bouton-primaire">{envoi ? "Ajout…" : "Ajouter"}</button>
      {message && <p role="alert" className="w-full text-xs text-red-700">{message}</p>}
    </form>
  );
}

export function ActionsRappel({ id, consultantId }: { id: string; consultantId: string }) {
  const { envoi, envoyer } = useEnvoi();
  return (
    <span className="flex gap-1">
      <form action={envoyer(terminerRappel)}><input type="hidden" name="id" value={id} /><input type="hidden" name="consultant_id" value={consultantId} /><button disabled={envoi} className="bouton-secondaire py-1 text-xs">✓ Fait</button></form>
      <form action={envoyer(supprimerRappel)}><input type="hidden" name="id" value={id} /><input type="hidden" name="consultant_id" value={consultantId} /><button disabled={envoi} aria-label="Supprimer le rappel" className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:text-red-700">✕</button></form>
    </span>
  );
}

export function FormulaireVivier({ consultantId, viviers }: { consultantId: string; viviers: { id: string; nom: string }[] }) {
  const { envoi, message, envoyer, formulaire } = useEnvoi();
  return (
    <form ref={formulaire} action={envoyer(ajouterAuVivier, { vider: true })} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="consultant_id" value={consultantId} />
      {viviers.length > 0 && (
        <select name="vivier_id" defaultValue="" className="champ">
          <option value="">Nouveau vivier…</option>
          {viviers.map((v) => <option key={v.id} value={v.id}>{v.nom}</option>)}
        </select>
      )}
      <input name="nom" maxLength={80} placeholder="Nom du nouveau vivier" className="champ min-w-40 flex-1" />
      <button disabled={envoi} className="bouton-secondaire">{envoi ? "Ajout…" : "Ajouter au vivier"}</button>
      {message && <p role="alert" className="w-full text-xs text-red-700">{message}</p>}
    </form>
  );
}

export function RetraitVivier({ vivierId, consultantId }: { vivierId: string; consultantId: string }) {
  const { envoi, envoyer } = useEnvoi();
  return (
    <form action={envoyer(retirerDuVivier)} className="inline">
      <input type="hidden" name="vivier_id" value={vivierId} /><input type="hidden" name="consultant_id" value={consultantId} />
      <button disabled={envoi} aria-label="Retirer du vivier" className="text-slate-400 hover:text-red-700">✕</button>
    </form>
  );
}

export function BoutonDispoConfirmee({ consultantId }: { consultantId: string }) {
  const { envoi, envoyer } = useEnvoi();
  return (
    <form action={envoyer(confirmerDisponibilite)}>
      <input type="hidden" name="consultant_id" value={consultantId} />
      <button disabled={envoi} className="bouton-secondaire py-1.5 text-xs" title="La disponibilité saisie est toujours juste : sa date de mise à jour passe à aujourd'hui">{envoi ? "…" : "✓ Dispo confirmée"}</button>
    </form>
  );
}
