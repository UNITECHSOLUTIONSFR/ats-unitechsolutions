"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Envoi d'un petit formulaire (29/12/2026) : l'action serveur s'exécute, son message de refus éventuel est gardé,
 * le formulaire est vidé si demandé (et si tout va bien), puis l'écran se rafraîchit.
 * « formulaire » se pose sur la balise <form> à vider.
 */
export function useEnvoi() {
  const router = useRouter();
  const formulaire = useRef<HTMLFormElement>(null);
  const [envoi, demarrer] = useTransition();
  const [message, setMessage] = useState("");
  const envoyer = (action: (f: FormData) => Promise<unknown>, options: { vider?: boolean } = {}) => (f: FormData) => demarrer(async () => {
    const r = (await action(f)) as { ok?: boolean; message?: string } | undefined;
    const refuse = !!r && r.ok === false;
    setMessage(refuse ? r.message ?? "Non enregistré." : "");
    if (!refuse && options.vider) formulaire.current?.reset();
    router.refresh();
  });
  return { envoi, message, envoyer, formulaire };
}
