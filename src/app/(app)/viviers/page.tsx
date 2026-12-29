import Link from "next/link";
import { exigerUtilisateur } from "@/lib/acces";
import { listeViviers } from "@/lib/viviers/lecture";
import { FormulaireNouveauVivier } from "./formulaires";

/** Viviers (29/12/2026) : listes de consultants nommées par l'équipe, partagées par tous. */
export default async function Viviers() {
  const { supabase } = await exigerUtilisateur();
  const viviers = await listeViviers(supabase);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-nuit">Viviers</h1>
        <p className="text-sm text-slate-500">Vos listes de consultants (« Java dispo Paris », « Chefs de projet à rappeler »…), partagées avec l&apos;équipe. On ajoute un consultant depuis sa fiche (bloc « Suivi »).</p>
      </div>
      <FormulaireNouveauVivier />
      {viviers.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {viviers.map((v) => (
            <li key={v.id}>
              <Link href={`/viviers/${v.id}`} className="carte flex items-center justify-between gap-3 px-4 py-4 hover:ring-marque-200">
                <span className="truncate font-semibold text-nuit">{v.nom}</span>
                <span className="pastille pastille-info shrink-0">{v.membres} consultant{v.membres > 1 ? "s" : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="carte px-4 py-6 text-center text-sm text-slate-500">Aucun vivier pour l&apos;instant. Créez le premier ci-dessus.</p>}
    </div>
  );
}
