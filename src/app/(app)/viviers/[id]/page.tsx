import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerUtilisateur } from "@/lib/acces";
import { membresVivier } from "@/lib/viviers/lecture";
import { classePastille } from "@/lib/statuts";
import { LIBELLES_STATUT } from "@/lib/metier/statuts";
import { FormulaireRenommer, RetraitMembre, SuppressionVivier } from "../formulaires";

/** Un vivier : ses consultants (les derniers ajoutés d'abord), renommer, retirer un consultant, supprimer le vivier. */
export default async function Vivier({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { utilisateur, supabase } = await exigerUtilisateur();
  const { data: vivier } = await supabase.from("viviers").select("id, nom, cree_par").eq("id", id).maybeSingle();
  if (!vivier) notFound();
  const membres = await membresVivier(supabase, id);
  const peutSupprimer = vivier.cree_par === utilisateur.id || utilisateur.role === "admin";
  return (
    <div className="space-y-5">
      <Link href="/viviers" className="text-sm font-semibold text-marque-600 hover:underline">← Tous les viviers</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-nuit">{vivier.nom}</h1>
          <p className="text-sm text-slate-500">{membres.length} consultant{membres.length > 1 ? "s" : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FormulaireRenommer vivierId={id} nom={vivier.nom} />
          {peutSupprimer && <SuppressionVivier vivierId={id} />}
        </div>
      </div>
      {membres.length ? (
        <ul className="space-y-2">
          {membres.map((m) => (
            <li key={m.consultant_id} className="carte flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <Link href={`/consultants/${m.consultant_id}`} className="font-semibold text-nuit hover:text-marque-700">{m.prenom === "—" ? "" : m.prenom} {m.nom}</Link>
                {m.intitule_poste && <span className="text-slate-500"> · {m.intitule_poste}</span>}
                <div className="truncate text-xs text-slate-500">{m.disponibilite || "Disponibilité non renseignée"} · ajouté le {new Date(m.ajoute_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</div>
              </div>
              {m.statut && <span className={classePastille(LIBELLES_STATUT[m.statut] ?? m.statut)}>{LIBELLES_STATUT[m.statut] ?? m.statut}</span>}
              <RetraitMembre vivierId={id} consultantId={m.consultant_id} />
            </li>
          ))}
        </ul>
      ) : <p className="carte px-4 py-6 text-center text-sm text-slate-500">Ce vivier est vide. Ajoutez des consultants depuis leur fiche (bloc « Suivi »).</p>}
    </div>
  );
}
