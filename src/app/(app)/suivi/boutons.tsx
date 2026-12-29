"use client";

import { useEnvoi } from "@/app/(app)/use-envoi";
import { terminerRappel } from "@/lib/rappels/actions";
import { confirmerDisponibilite } from "@/lib/suivi/actions";

/** Petit bouton d'action des listes du Suivi : réagit tout de suite, puis la liste se met à jour. */
function BoutonAction({ action, champs, libelle }: { action: (f: FormData) => Promise<void>; champs: Record<string, string>; libelle: string }) {
  const { envoi, envoyer } = useEnvoi();
  return (
    <form action={envoyer(action)}>
      {Object.entries(champs).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button disabled={envoi} className="bouton-secondaire py-1 text-xs">{envoi ? "✓" : libelle}</button>
    </form>
  );
}

export const BoutonRappelFait = ({ id, consultantId }: { id: string; consultantId: string }) => <BoutonAction action={terminerRappel} champs={{ id, consultant_id: consultantId }} libelle="✓ Fait" />;
export const BoutonDispo = ({ consultantId }: { consultantId: string }) => <BoutonAction action={confirmerDisponibilite} champs={{ consultant_id: consultantId }} libelle="✓ Dispo confirmée" />;
