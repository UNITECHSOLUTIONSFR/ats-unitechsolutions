"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { modifierConsultant } from "@/lib/consultants/actions";

/**
 * Formulaire « Modifier la fiche » (30/11/2026) : message après « Enregistrer » (enregistré, aucun changement, erreur) ;
 * les cases gardent leurs valeurs (plus de cases vidées après l'envoi) ; une case remplie que l'on vide demande
 * confirmation, sinon la valeur enregistrée est gardée.
 */
export default function FormulaireFiche({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const formulaire = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const donnees = new FormData(f);
    // Cases qui étaient remplies et qui sont maintenant vides : vidées volontairement ?
    const videes = [...f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name], textarea[name]")]
      .filter((c) => c.type !== "hidden" && c.defaultValue.trim() !== "" && c.value.trim() === "");
    if (videes.length) {
      const noms = videes.map((c) => c.closest("label")?.querySelector("span")?.textContent?.trim() || c.name).join(", ");
      if (window.confirm(`Vider ces cases : ${noms} ?\nOK = vider · Annuler = garder les valeurs enregistrées`)) videes.forEach((c) => donnees.append("effacer", c.name));
    }
    setMessage(null);
    demarrer(async () => {
      try {
        const r = await modifierConsultant(donnees);
        setMessage({ ok: r.ok, texte: r.message });
        router.refresh();
      } catch (err) {
        // Redirection (erreur expliquée sur la fiche) : laissée faire par Next.
        if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
        setMessage({ ok: false, texte: "Rien n'a été enregistré : la connexion a échoué. Réessayez." });
      }
    });
  }

  return (
    <form ref={formulaire} onSubmit={envoyer} className="space-y-3 carte p-6 text-sm">
      {children}
      <button disabled={enCours} className="bouton-primaire w-full justify-center">{enCours ? "Enregistrement…" : "Enregistrer"}</button>
      {message && <p role="status" className={`rounded-lg px-3 py-2 text-sm font-semibold ${message.ok ? "bg-[#dcfce7] text-[#15803d]" : "bg-red-50 text-red-700"}`}>{message.texte}</p>}
    </form>
  );
}
