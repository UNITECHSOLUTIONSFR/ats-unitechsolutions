import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rappelsAFaire } from "@/lib/rappels/lecture";
import { etatRappel, jourParis } from "@/lib/rappels/regles";
import { envoisEnAttente, missionsSansEnvoi } from "@/lib/suivi/lecture";

/** « Ma journée » sur l'accueil (29/12/2026) : mes rappels du jour et en retard, et ce qui attend dans le Suivi. */
export default async function MaJournee({ supabase, moi }: { supabase: SupabaseClient; moi: string }) {
  const aujourdhui = jourParis();
  const [rappels, envois, missions] = await Promise.all([rappelsAFaire(supabase, moi, aujourdhui), envoisEnAttente(supabase), missionsSansEnvoi(supabase)]);
  const mesMissions = missions.filter((m) => !m.responsable_id || m.responsable_id === moi).length;
  const retards = rappels.filter((r) => etatRappel(r.le, aujourdhui) === "en_retard").length;
  return (
    <section className="carte space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-[-0.02em] text-nuit">Ma journée</h2>
        <Link href="/suivi" className="text-sm font-semibold text-marque-600 hover:underline">Tout le suivi →</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Compteur lien="/suivi?onglet=rappels" valeur={rappels.length} libelle={`rappel${rappels.length > 1 ? "s" : ""} à faire${retards ? ` (dont ${retards} en retard)` : ""}`} alerte={retards > 0} />
        <Compteur lien="/suivi?onglet=envois" valeur={envois.length} libelle={`profil${envois.length > 1 ? "s" : ""} envoyé${envois.length > 1 ? "s" : ""} au client sans réponse`} />
        <Compteur lien="/suivi?onglet=missions" valeur={mesMissions} libelle={`de mes missions sans profil envoyé`} />
      </div>
      {rappels.length > 0 && (
        <ul className="space-y-1.5 text-sm">
          {rappels.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2">
              <span className={etatRappel(r.le, aujourdhui) === "en_retard" ? "pastille pastille-rouge" : "pastille pastille-orange"}>{new Date(`${r.le}T12:00:00Z`).toLocaleDateString("fr-FR")}</span>
              <Link href={`/consultants/${r.consultant_id}`} className="font-semibold text-nuit hover:text-marque-700">{r.consultant?.prenom} {r.consultant?.nom}</Link>
              <span className="min-w-0 flex-1 truncate text-slate-500">{r.motif || "Rappeler"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Compteur({ lien, valeur, libelle, alerte }: { lien: string; valeur: number; libelle: string; alerte?: boolean }) {
  return (
    <Link href={lien} className={`rounded-xl px-4 py-3 ring-1 hover:ring-marque-200 ${alerte ? "bg-red-50 ring-red-200" : "bg-slate-50 ring-slate-200/70"}`}>
      <div className={`text-2xl font-bold tabular-nums ${alerte ? "text-red-700" : "text-nuit"}`}>{valeur.toLocaleString("fr-FR")}</div>
      <div className="text-xs text-slate-500">{libelle}</div>
    </Link>
  );
}
