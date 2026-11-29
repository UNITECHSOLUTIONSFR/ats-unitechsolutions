import Link from "next/link";

/** Onglets de l'écran Consultants : tableau de suivi, profils venus de Collective (24/11/2026), disponibles maintenant. */
export function Onglets({ actif, nombre, total, dispo }: { actif: "tableau" | "collective" | "dispo"; nombre?: number | null; total?: number | null; dispo?: number | null }) {
  const classe = (oui: boolean) => `flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${oui ? "bg-white text-marque-600 shadow-sm ring-1 ring-[#e2e8f0]" : "text-slate-600 hover:text-nuit"}`;
  const compte = (n?: number | null) => (n ? <span className="rounded-md bg-[#eef4ff] px-1.5 py-0.5 font-mono text-[11px] text-marque-700">{n.toLocaleString("fr-FR")}</span> : null);
  return (
    <nav className="flex flex-wrap gap-1 rounded-2xl bg-[#eef2fb] p-1" aria-label="Onglets Consultants">
      <Link href="/consultants" className={classe(actif === "tableau")}>▦ Tableau de suivi {compte(total)}</Link>
      <Link href="/consultants?onglet=collective" className={classe(actif === "collective")}>◎ Collective {compte(nombre)}</Link>
      <Link href="/consultants?vue=dispo" className={classe(actif === "dispo")}><span className="h-2 w-2 rounded-full bg-emerald-500" />Dispo immédiate {dispo !== undefined && dispo !== null && <span className="rounded-md bg-[#dcfce7] px-1.5 py-0.5 font-mono text-[11px] text-[#15803d]">{dispo.toLocaleString("fr-FR")}</span>}</Link>
    </nav>
  );
}
