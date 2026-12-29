import Link from "next/link";
import { exigerUtilisateur } from "@/lib/acces";
import { Contacts, Dispos, Doublons, Envois, Incomplets, Missions, Rappels, type Params } from "./onglets";

const ONGLETS = [
  ["rappels", "Rappels"], ["dispos", "Disponibilités"], ["contacts", "Derniers contacts"], ["envois", "Envoyés au client"],
  ["missions", "Missions sans envoi"], ["incomplets", "Dossiers incomplets"], ["doublons", "Doublons"],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

/** Écran « Suivi » (29/12/2026) : ce qu'il y a à faire aujourd'hui, liste par liste. Règles simples, sans IA. */
export default async function Suivi({ searchParams }: { searchParams: Promise<Params> }) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const p = await searchParams;
  const onglet: Onglet = (ONGLETS.find(([o]) => o === p.onglet)?.[0] ?? "rappels");
  const { data: equipe } = await supabase.rpc("responsables_possibles");
  const nom = new Map(((equipe ?? []) as { id: string; nom: string }[]).map((u) => [u.id, u.nom]));
  const lien = (changes: Params) => { const q = new URLSearchParams(Object.entries({ ...p, ...changes }).filter(([, v]) => v) as [string, string][]); return `/suivi?${q}`; };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-nuit">Suivi</h1>
        <p className="text-sm text-slate-500">Ce qu&apos;il y a à faire : rappels, disponibilités à relancer, clients à relancer, dossiers à compléter.</p>
      </div>
      <nav className="flex gap-6 overflow-x-auto border-b border-slate-200/80">
        {ONGLETS.map(([o, libelle]) => (
          <Link key={o} href={`/suivi?onglet=${o}`} className={`-mb-px shrink-0 border-b-2 px-1 pb-3 text-[15px] font-semibold ${onglet === o ? "border-marque-600 text-nuit" : "border-transparent text-slate-500 hover:text-nuit"}`}>{libelle}</Link>
        ))}
      </nav>
      {onglet === "rappels" && <Rappels supabase={supabase} moi={utilisateur.id} tous={p.pour === "tous"} nom={nom} lien={lien} />}
      {onglet === "dispos" && <Dispos supabase={supabase} p={p} lien={lien} />}
      {onglet === "contacts" && <Contacts supabase={supabase} p={p} lien={lien} />}
      {onglet === "envois" && <Envois supabase={supabase} />}
      {onglet === "missions" && <Missions supabase={supabase} nom={nom} moi={utilisateur.id} />}
      {onglet === "incomplets" && <Incomplets supabase={supabase} p={p} lien={lien} />}
      {onglet === "doublons" && <Doublons supabase={supabase} estAdmin={utilisateur.role === "admin"} />}
    </div>
  );
}
