"use client";

import { useTransition } from "react";
import { useEnvoi } from "@/app/(app)/use-envoi";
import { creerVivier, renommerVivier, retirerDuVivier, supprimerVivier } from "@/lib/viviers/actions";

export function FormulaireNouveauVivier() {
  const { envoi, message, envoyer, formulaire } = useEnvoi();
  return (
    <form ref={formulaire} action={envoyer(creerVivier, { vider: true })} className="carte flex flex-wrap items-center gap-2 p-4">
      <input name="nom" required maxLength={80} placeholder="Nom du nouveau vivier (ex. Java dispo Paris)" className="champ min-w-60 flex-1" />
      <button disabled={envoi} className="bouton-primaire">{envoi ? "Création…" : "Créer le vivier"}</button>
      {message && <p role="alert" className="w-full text-xs text-red-700">{message}</p>}
    </form>
  );
}

export function FormulaireRenommer({ vivierId, nom }: { vivierId: string; nom: string }) {
  const { envoi, message, envoyer } = useEnvoi();
  return (
    <form action={envoyer(renommerVivier)} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="vivier_id" value={vivierId} />
      <input name="nom" required maxLength={80} defaultValue={nom} aria-label="Nom du vivier" className="champ" />
      <button disabled={envoi} className="bouton-secondaire">{envoi ? "…" : "Renommer"}</button>
      {message && <p role="alert" className="w-full text-xs text-red-700">{message}</p>}
    </form>
  );
}

export function RetraitMembre({ vivierId, consultantId }: { vivierId: string; consultantId: string }) {
  const { envoi, envoyer } = useEnvoi();
  return (
    <form action={envoyer(retirerDuVivier)}>
      <input type="hidden" name="vivier_id" value={vivierId} /><input type="hidden" name="consultant_id" value={consultantId} />
      <button disabled={envoi} className="bouton-secondaire py-1 text-xs">Retirer</button>
    </form>
  );
}

/** Suppression du vivier, après confirmation (les fiches ne sont jamais supprimées). */
export function SuppressionVivier({ vivierId }: { vivierId: string }) {
  const [envoi, demarrer] = useTransition();
  return (
    <form action={(f) => { if (confirm("Supprimer ce vivier ? Les fiches des consultants ne sont pas touchées.")) demarrer(() => supprimerVivier(f)); }}>
      <input type="hidden" name="vivier_id" value={vivierId} />
      <button disabled={envoi} className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50">{envoi ? "…" : "Supprimer le vivier"}</button>
    </form>
  );
}
