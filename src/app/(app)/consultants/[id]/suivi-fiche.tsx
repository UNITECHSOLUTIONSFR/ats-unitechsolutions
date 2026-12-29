import { rappelsFiche } from "@/lib/rappels/lecture";
import { listeViviers, viviersDeLaFiche } from "@/lib/viviers/lecture";
import { etatRappel, jourParis } from "@/lib/rappels/regles";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BoutonDispoConfirmee, FormulaireRappel, FormulaireVivier, ActionsRappel, RetraitVivier } from "./suivi-fiche-formulaires";
import Link from "next/link";

const COULEUR = { en_retard: "text-red-700", aujourdhui: "text-amber-700", a_venir: "text-slate-600" } as const;

/** Bloc « Suivi » de la fiche (29/12/2026) : rappels, viviers et confirmation de la disponibilité. Lit ses propres données. */
export default async function SuiviFiche({ supabase, consultantId, moi, equipe }: { supabase: SupabaseClient; consultantId: string; moi: string; equipe: { id: string; nom: string }[] }) {
  const [rappels, viviers, siens] = await Promise.all([rappelsFiche(supabase, consultantId), listeViviers(supabase), viviersDeLaFiche(supabase, consultantId)]);
  const nom = new Map(equipe.map((u) => [u.id, u.nom]));
  const aujourdhui = jourParis();
  const dans = new Set(siens);
  return (
    <section className="carte space-y-4 p-6 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="titre-section">Suivi</h2>
        <BoutonDispoConfirmee consultantId={consultantId} />
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold text-nuit">Rappels</h3>
        <FormulaireRappel consultantId={consultantId} moi={moi} equipe={equipe} aujourdhui={aujourdhui} />
        {rappels.length ? (
          <ul className="space-y-1.5">
            {rappels.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-slate-200/70 ${r.fait_le ? "bg-slate-50 text-slate-400 line-through" : "bg-white"}`}>
                <span className={`font-semibold tabular-nums ${r.fait_le ? "" : COULEUR[etatRappel(r.le, aujourdhui)]}`}>{new Date(`${r.le}T12:00:00Z`).toLocaleDateString("fr-FR")}</span>
                <span className="min-w-0 flex-1">{r.motif || "Rappeler"} · <span className="text-slate-500">{nom.get(r.pour) ?? "—"}</span></span>
                {!r.fait_le && <ActionsRappel id={r.id} consultantId={consultantId} />}
              </li>
            ))}
          </ul>
        ) : <p className="text-slate-500">Aucun rappel.</p>}
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold text-nuit">Viviers</h3>
        <div className="flex flex-wrap gap-1.5">
          {viviers.filter((v) => dans.has(v.id)).map((v) => (
            <span key={v.id} className="pastille pastille-info inline-flex items-center gap-1">
              <Link href={`/viviers/${v.id}`} className="hover:underline">{v.nom}</Link>
              <RetraitVivier vivierId={v.id} consultantId={consultantId} />
            </span>
          ))}
          {!dans.size && <span className="text-slate-500">Dans aucun vivier.</span>}
        </div>
        <FormulaireVivier consultantId={consultantId} viviers={viviers.filter((v) => !dans.has(v.id)).map((v) => ({ id: v.id, nom: v.nom }))} />
      </div>
    </section>
  );
}
