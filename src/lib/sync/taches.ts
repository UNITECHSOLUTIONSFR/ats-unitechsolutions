import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collecterAnalyse, envoyerAnalyse } from "@/lib/analyse-cv/coeur";
import { traiterEmails } from "@/lib/emails/traitement";
import { demanderPassageMatching } from "@/lib/supabase/taches";
import { envoiActif } from "@/lib/relance/modele";
import { envoyerLot } from "@/lib/relance/envoi";
import { synchroniserCV } from "./cv";
import { reprendreIllisibles } from "@/lib/analyse-cv/illisibles";
import { actualiserPDFUnitech, deposerCVEmails } from "@/lib/cv-unitech/service";
import { sauvegarderDansSharePoint } from "./sauvegarde";
import { synchroniserExcel } from "./excel";
import { synchroniserTrello } from "@/lib/trello/synchro";
import { trelloConfigure } from "@/lib/trello/client";

export const TACHES = {
  excel: { type: "synchro_excel", libelle: "Fichier Excel de suivi" },
  excel_lecture: { type: "synchro_excel_lecture", libelle: "Fichier Excel de suivi (relecture)" },
  cv: { type: "synchro_cv", libelle: "CV SharePoint (association, fiches, analyse)" },
  emails: { type: "synchro_emails", libelle: "Candidatures email" },
  sauvegarde: { type: "sauvegarde_hebdo", libelle: "Sauvegarde Excel dans SharePoint (chaque semaine)" },
  relance: { type: "relance_disponibilite", libelle: "Relance des disponibilités (envoi du lot suivant)" },
  trello: { type: "synchro_trello", libelle: "Missions Trello (lecture seule)" },
} as const;
export type NomTache = keyof typeof TACHES;

/**
 * Deux planificateurs (GitHub et, en secours, Supabase) appellent les mêmes tâches : une tâche planifiée déjà faite
 * récemment, ou en cours, n'est pas relancée. Délai en minutes. Les lancements depuis l'application ne sont pas concernés.
 */
const DEJA_FAITE_MINUTES: Partial<Record<NomTache, number>> = { excel: 360, excel_lecture: 360, cv: 360, emails: 30, sauvegarde: 3 * 24 * 60, trello: 30 };

export async function tacheDejaFaite(nom: NomTache, supabase: SupabaseClient, maintenant = Date.now()): Promise<string | null> {
  const delai = DEJA_FAITE_MINUTES[nom];
  if (!delai) return null;
  const { data } = await supabase.from("executions").select("debut, statut, rapport").eq("type", TACHES[nom].type)
    .gte("debut", new Date(maintenant - Math.max(delai, 15) * 60_000).toISOString()).order("debut", { ascending: false }).limit(5);
  for (const e of data ?? []) {
    // Tâche Excel terminée mais relecture reportée (ou cases restant à recopier) : pas « faite », on peut la relancer.
    const r = (e.rapport ?? {}) as { relectureReportee?: boolean; disponibilites?: { restantes?: number } };
    if (e.statut === "termine" && nom === "excel" && (r.relectureReportee || (r.disponibilites?.restantes ?? 0) > 0)) continue;
    // Tâche CV terminée mais résultats d'analyse pas tous enregistrés : on peut la relancer.
    if (e.statut === "termine" && nom === "cv" && /la suite au prochain passage/.test(String((e.rapport as { resultatsAnalyse?: string } | null)?.resultatsAnalyse ?? ""))) continue;
    if (e.statut === "termine") return `déjà faite à ${new Date(e.debut).toISOString()}`;
    if (e.statut === "en_cours" && maintenant - Date.parse(e.debut) < 6 * 60_000) return "déjà en cours";
  }
  return null;
}

/** Exécute une tâche planifiée et la trace dans le journal des traitements (rapport du matin). */
export async function executerTache(nom: NomTache, supabase: SupabaseClient, options: { planifiee?: boolean } = {}): Promise<{ ok: boolean; rapport: Record<string, unknown> }> {
  if (options.planifiee) {
    const deja = await tacheDejaFaite(nom, supabase);
    if (deja) {
      // Lecture des CV déjà faite : on récupère quand même les résultats d'une analyse IA terminée (sans rien relancer).
      if (nom === "cv") {
        const r = await collecterAnalyse(supabase).catch((e) => ({ erreur: (e as Error).message, message: undefined }));
        return { ok: true, rapport: { ignoree: deja, resultatsAnalyse: r.message ?? r.erreur } };
      }
      return { ok: true, rapport: { ignoree: deja } };
    }
  }
  // Exécution coupée par la limite de 5 minutes de l'hébergeur : restée « en cours », elle est close en échec.
  await supabase.from("executions").update({ fin: new Date().toISOString(), statut: "echec", erreurs: 1, rapport: { erreur: "interrompue (durée maximale dépassée)" } })
    .eq("type", TACHES[nom].type).eq("statut", "en_cours").lt("debut", new Date(Date.now() - 6 * 60_000).toISOString());
  // Excel : jamais deux passages en même temps (synchronisation et relecture lisent et écrivent le même fichier).
  if (nom === "excel" || nom === "excel_lecture") {
    const { data: enCours } = await supabase.from("executions").select("id").in("type", [TACHES.excel.type, TACHES.excel_lecture.type])
      .eq("statut", "en_cours").gte("debut", new Date(Date.now() - 6 * 60_000).toISOString()).limit(1);
    if (enCours?.length) return { ok: true, rapport: { ignoree: "une synchronisation de l'Excel est déjà en cours : réessayez dans quelques minutes" } };
  }
  const { data: execution } = await supabase.from("executions").insert({ type: TACHES[nom].type }).select("id").single();
  let rapport: Record<string, unknown> = {};
  let ok = true;
  try {
    if (nom === "excel") rapport = { ...(await synchroniserExcel(supabase)) };
    // Relecture seule (20 minutes après l'écriture) : chaque partie a ses 5 minutes.
    if (nom === "excel_lecture") rapport = { ...(await synchroniserExcel(supabase, { lecture: "toujours" })) };
    if (nom === "cv") {
      // Résultats de l'analyse lancée la veille, puis nouveaux fichiers, puis nouvelle analyse (lot à 50 %).
      // La tâche dure souvent 3 à 5 minutes (limite de l'hébergeur : 5) : les étapes secondaires sont reportées
      // au passage suivant s'il ne reste plus assez de temps, pour que la tâche se termine toujours proprement.
      const debut = Date.now();
      const reporte = { reportee: "manque de temps, faite au prochain passage" };
      const tempsRestant = (marge: number) => Date.now() - debut < 270_000 - marge;
      // Durée de chaque étape notée au fur et à mesure : si la tâche est coupée, on sait où.
      const etapes: Record<string, number> = {};
      const noter = async (nomEtape: string, t0: number) => {
        etapes[nomEtape] = Math.round((Date.now() - t0) / 1000);
        if (execution) await supabase.from("executions").update({ rapport: { etapes_secondes: etapes } }).eq("id", execution.id);
      };
      let t = Date.now();
      const resultats = await collecterAnalyse(supabase);
      await noter("resultats_analyse", t); t = Date.now();
      const synchro = await synchroniserCV(supabase);
      await noter("lecture_sharepoint", t);
      // CV illisibles (vieux .doc, scans) : une dizaine repris par nuit, avant l'envoi de l'analyse.
      const illisibles = tempsRestant(90_000) ? await reprendreIllisibles(supabase).catch((e) => ({ erreur: (e as Error).message })) : reporte;
      const envoi = tempsRestant(30_000) ? await envoyerAnalyse(supabase) : { message: reporte.reportee, erreur: undefined };
      // CV reçus par email : Word et PDF Unitech déposés dans SharePoint (une fois le rendu validé).
      const cvUnitech = tempsRestant(60_000) ? await deposerCVEmails(supabase).catch((e) => ({ erreur: (e as Error).message })) : reporte;
      // Word Unitech corrigés dans SharePoint depuis leur dernier PDF : PDF mis à jour.
      const pdfUnitech = tempsRestant(60_000) ? await actualiserPDFUnitech(supabase).catch((e) => ({ erreur: (e as Error).message })) : reporte;
      rapport = { synchro, illisibles, cvUnitech, pdfUnitech, resultatsAnalyse: resultats.message ?? resultats.erreur, envoiAnalyse: envoi.message ?? envoi.erreur, etapes_secondes: { ...etapes, total: Math.round((Date.now() - debut) / 1000) } };
    }
    if (nom === "emails") {
      const r = await traiterEmails(supabase);
      rapport = { ...r };
      // Candidatures reçues : comparées aux missions travaillées dès que leur CV est lu (règle du 02/12/2026).
      if (r.candidatures > 0) await demanderPassageMatching(supabase).catch(() => false);
    }
    if (nom === "trello") {
      if (!trelloConfigure()) throw new Error("clé Trello non saisie dans Vercel");
      // Version d'aperçu : même base que le site en ligne, donc aucune lecture réelle (seulement Paramètres → Trello, en simulation).
      if (process.env.VERCEL_ENV === "preview") throw new Error("version d'aperçu : lecture réelle de Trello désactivée");
      rapport = { ...(await synchroniserTrello(supabase)) };
    }
    if (nom === "sauvegarde") rapport = { ...(await sauvegarderDansSharePoint(supabase)) };
    if (nom === "relance") {
      if (!envoiActif()) throw new Error("envoi des emails non branché (Exchange)");
      // Un appel = jusqu'à 4 lots espacés d'une minute (rythme toléré par Exchange), dans la limite des 5 minutes.
      const total = { envoyes: 0, erreurs: 0, termines: 0 };
      const debut = Date.now();
      for (let lot = 0; lot < 4 && Date.now() - debut < 200_000; lot++) {
        const b = await envoyerLot(supabase, process.env.URL_SITE ?? "https://ats-unitechsolutions.vercel.app");
        total.envoyes += b.envoyes; total.erreurs += b.erreurs; total.termines += b.termines;
        if (!b.envoyes) break;
        if (lot < 3) await new Promise((ok) => setTimeout(ok, 60_000));
      }
      rapport = { ...total };
    }
  } catch (e) {
    ok = false;
    rapport = { erreur: (e as Error).message };
  }
  if (execution) {
    await supabase.from("executions").update({
      fin: new Date().toISOString(), statut: ok ? "termine" : "echec", erreurs: ok ? 0 : 1, rapport,
    }).eq("id", execution.id);
  }
  return { ok, rapport };
}
