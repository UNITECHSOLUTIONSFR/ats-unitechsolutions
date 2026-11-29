import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { clientSupabaseServeur, utilisateurConnecte } from "@/lib/supabase/serveur";
import { calculerStatistiques, PERIODES, periodeValide } from "@/lib/statistiques/calcul";

const SOURCES: Record<string, string> = { email: "Candidatures email", sharepoint: "CV SharePoint", manuel: "Saisie à la main", api: "Collective (API)", import_annexe: "Import de fichier" };
const ETAPES: [string, string][] = [["propose", "Proposés"], ["appele", "Appelés"], ["envoye_client", "Envoyés au client"], ["retenu", "Retenus"], ["refuse", "Refusés"]];

/** Export Excel des statistiques de la période (administrateurs, journalisé). Aucune donnée personnelle : seulement des nombres. */
export async function GET(r: Request) {
  const [utilisateur, supabase] = await Promise.all([utilisateurConnecte(), clientSupabaseServeur()]);
  if (!utilisateur || !supabase || utilisateur.role !== "admin") return new NextResponse("Réservé aux administrateurs.", { status: 403 });
  const periode = periodeValide(new URL(r.url).searchParams.get("periode"));
  const st = await calculerStatistiques(supabase, periode);
  const wb = new ExcelJS.Workbook();
  const resume = wb.addWorksheet("Résumé");
  resume.columns = [{ header: "Indicateur", width: 40 }, { header: "Valeur", width: 16 }];
  resume.addRows([
    ["Période", PERIODES.find(([p]) => p === periode)![1]],
    ["Nouveaux profils (hors import initial)", st.total],
    ["Missions ouvertes", st.missions.ouverte ?? 0],
    ["Missions pourvues", st.missions.pourvue ?? 0],
    ["Profils retenus par un client", st.parStatut.retenu ?? 0],
    ["Délai moyen avant 1er envoi (jours)", st.delaiMoyen === null ? "—" : Math.round(st.delaiMoyen * 10) / 10],
  ]);
  const barres = wb.addWorksheet(periode === "annee" ? "Par mois" : "Par semaine");
  barres.columns = [{ header: periode === "annee" ? "Mois" : "Semaine du", width: 16 }, { header: "Nouveaux profils", width: 18 }];
  st.barres.forEach((b) => barres.addRow([b.libelle, b.n]));
  const src = wb.addWorksheet("Sources");
  src.columns = [{ header: "Source", width: 30 }, { header: "Profils", width: 12 }];
  st.sources.forEach(([k, n]) => src.addRow([SOURCES[k] ?? k, n]));
  const suivi = wb.addWorksheet("Propositions");
  suivi.columns = [{ header: "Étape", width: 24 }, { header: "Consultants", width: 14 }];
  ETAPES.forEach(([k, l]) => suivi.addRow([l, st.parStatut[k] ?? 0]));
  for (const ws of [resume, barres, src, suivi]) ws.getRow(1).font = { bold: true };
  await supabase.from("journal_acces").insert({ utilisateur_id: utilisateur.id, action: "export", consultant_id: null, details: { statistiques: periode } });
  return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="statistiques-${periode}.xlsx"` },
  });
}
