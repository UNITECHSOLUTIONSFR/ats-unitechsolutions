"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/acces";
import { dateValable } from "./regles";

/** Ajoute un rappel « à rappeler le … » sur une fiche, pour soi ou pour une autre personne de l'équipe. */
export async function ajouterRappel(formData: FormData): Promise<{ ok: boolean; message?: string }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const consultantId = String(formData.get("consultant_id") ?? ""), le = String(formData.get("le") ?? "");
  const motif = String(formData.get("motif") ?? "").trim(), pour = String(formData.get("pour") ?? "") || utilisateur.id;
  if (!consultantId || !dateValable(le)) return { ok: false, message: "Choisissez une date." };
  if (motif.length > 300) return { ok: false, message: "Motif trop long (300 caractères au plus)." };
  const { error } = await supabase.from("rappels").insert({ consultant_id: consultantId, le, motif, pour, cree_par: utilisateur.id });
  revalidatePath(`/consultants/${consultantId}`);
  revalidatePath("/suivi");
  return error ? { ok: false, message: "Rappel non enregistré." } : { ok: true };
}

/** Marque un rappel comme fait (il reste visible sur la fiche, barré). */
export async function terminerRappel(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  await supabase.from("rappels").update({ fait_le: new Date().toISOString() }).eq("id", String(formData.get("id")));
  revalidatePath(`/consultants/${String(formData.get("consultant_id") ?? "")}`);
  revalidatePath("/suivi");
  revalidatePath("/");
}

export async function supprimerRappel(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  await supabase.from("rappels").delete().eq("id", String(formData.get("id")));
  revalidatePath(`/consultants/${String(formData.get("consultant_id") ?? "")}`);
  revalidatePath("/suivi");
}
