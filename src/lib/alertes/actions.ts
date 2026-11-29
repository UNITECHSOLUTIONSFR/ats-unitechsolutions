"use server";

import { revalidatePath, updateTag } from "next/cache";
import { exigerUtilisateur } from "@/lib/acces";

/** Marque une alerte comme résolue ou ignorée (trace de qui et quand). */
export async function traiterAlerte(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const statut = formData.get("statut") === "ignoree" ? "ignoree" : "resolue";
  await supabase.from("alertes").update({ statut, resolue_par: utilisateur.id, resolue_le: new Date().toISOString() }).eq("id", String(formData.get("id")));
  revalidatePath("/alertes");
  updateTag("accueil");
  revalidatePath("/");
}

/** Traite une alerte (bouton de la ligne) ou toutes les alertes cochées : « resolue:<id> », « ignoree:selection »… */
export async function traiterAlertes(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const [statutDemande, cible] = String(formData.get("action") ?? "").split(":");
  const statut = statutDemande === "ignoree" ? "ignoree" : "resolue";
  const ids = (cible === "selection" ? formData.getAll("ids").map(String) : [cible]).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 500);
  if (!ids.length) return;
  await supabase.from("alertes").update({ statut, resolue_par: utilisateur.id, resolue_le: new Date().toISOString() }).in("id", ids);
  revalidatePath("/alertes");
  updateTag("accueil");
  revalidatePath("/");
}

/** Décision 8A : rattache le CV d'une alerte « CV à rattacher » à la fiche choisie, en un clic (« alerte:fiche » ou lien collé). */
export async function rattacherCV(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const [alerteId, choix] = String(formData.get("rattacher") ?? "").split(":");
  const colle = String(formData.get(`fiche_${alerteId}`) ?? "");
  const ficheId = (choix || /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(colle)?.[1] || "").toLowerCase();
  if (!/^[0-9a-f-]{36}$/i.test(alerteId) || !/^[0-9a-f-]{36}$/i.test(ficheId)) return;
  const { data: a } = await supabase.from("alertes").select("document_id").eq("id", alerteId).eq("type", "cv_a_rattacher").maybeSingle();
  if (!a?.document_id) return;
  await supabase.from("documents").update({ consultant_id: ficheId }).eq("id", a.document_id);
  await supabase.from("alertes").update({ statut: "resolue", consultant_id: ficheId, resolue_par: utilisateur.id, resolue_le: new Date().toISOString() }).eq("id", alerteId);
  await supabase.from("consultants_historique").insert({ consultant_id: ficheId, source: "interface", par: utilisateur.id, modifications: { cv: { avant: null, apres: "CV rattaché depuis « Cas à vérifier »" } } });
  revalidatePath("/alertes");
  updateTag("accueil");
  revalidatePath("/");
}


/** Champs de la fiche qu'une case de l'Excel peut remplir directement (conflit réglé en gardant la valeur de l'Excel). */
const CHAMPS_TEXTE = ["prenom", "nom", "trigramme", "email", "email_2", "intitule_poste", "localisation", "notes", "experience", "tjm_salaire", "linkedin", "cv_lien", "commentaire_email", "disponibilite"];

/**
 * Conflit avec l'Excel (règle « la dernière modification gagne », 29/11/2026) : la même case a été changée dans l'outil et
 * dans l'Excel. « outil:<id> » : la valeur de l'outil est écrite dans l'Excel la nuit suivante ; « excel:<id> » : la fiche
 * prend la valeur de l'Excel. Dans les deux cas, l'alerte est résolue et la décision tracée.
 */
/**
 * Boutons à choix (« Rattacher à … », « Garder l'outil / l'Excel ») : le choix est lié au bouton (bind) et non plus
 * passé par son attribut name, que React remplace quand le bouton a sa propre action (le choix était perdu).
 */
export async function rattacherCVChoix(choix: string, formData: FormData) {
  formData.set("rattacher", choix);
  return rattacherCV(formData);
}
export async function reglerConflitExcelChoix(choix: string, formData: FormData) {
  formData.set("conflit", choix);
  return reglerConflitExcel(formData);
}

export async function reglerConflitExcel(formData: FormData) {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const [choix, alerteId] = String(formData.get("conflit") ?? "").split(":");
  if (!/^[0-9a-f-]{36}$/i.test(alerteId) || !["outil", "excel"].includes(choix)) return;
  const { data: a } = await supabase.from("alertes").select("consultant_id, details").eq("id", alerteId).eq("type", "conflit_excel").maybeSingle();
  const d = (a?.details ?? {}) as { colonne?: string; champ?: string | null; outil?: string; excel?: string };
  if (!a?.consultant_id || !d.colonne) return;
  const { data: c } = await supabase.from("consultants").select("excel_maj_en_attente").eq("id", a.consultant_id).maybeSingle();
  if (choix === "outil") {
    const attente = (c?.excel_maj_en_attente ?? {}) as { cellules?: Record<string, string>; ecraser?: string[] };
    await supabase.from("consultants").update({ excel_maj_en_attente: {
      ...attente, cellules: { ...(attente.cellules ?? {}), [d.colonne]: d.outil ?? "" }, ecraser: [...new Set([...(attente.ecraser ?? []), d.colonne])],
    } }).eq("id", a.consultant_id);
  } else if (d.champ === "telephone") {
    const { normaliserTelephone } = await import("@/lib/metier/telephone");
    const t = normaliserTelephone(d.excel ?? "");
    await supabase.from("consultants").update({ telephone_e164: t.e164, telephone_brut: t.e164 ? null : d.excel || null }).eq("id", a.consultant_id);
  } else if (d.champ && CHAMPS_TEXTE.includes(d.champ)) {
    await supabase.from("consultants").update({ [d.champ]: d.excel || null }).eq("id", a.consultant_id);
  }
  await supabase.from("consultants_historique").insert({ consultant_id: a.consultant_id, source: "interface", par: utilisateur.id,
    modifications: { [`conflit.${d.colonne}`]: { avant: choix === "outil" ? d.excel : d.outil, apres: choix === "outil" ? d.outil : d.excel } } });
  await supabase.from("alertes").update({ statut: "resolue", resolue_par: utilisateur.id, resolue_le: new Date().toISOString() }).eq("id", alerteId);
  revalidatePath("/alertes");
  updateTag("accueil");
  revalidatePath("/");
}
