"use client";

/** Rapport PDF : l'écran est imprimé par le navigateur (« Enregistrer au format PDF »), sans menu ni boutons. */
export function BoutonImprimer({ libelle = "▤ Rapport PDF", secondaire }: { libelle?: string; secondaire?: boolean }) {
  return <button type="button" onClick={() => window.print()} className={secondaire ? "bouton-secondaire" : "bouton-primaire"}>{libelle}</button>;
}
