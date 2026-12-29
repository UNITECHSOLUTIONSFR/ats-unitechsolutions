"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/acces";

/** « Dispo confirmée » : la disponibilité saisie est toujours juste, sa date de mise à jour passe à aujourd'hui. */
export async function confirmerDisponibilite(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  const id = String(formData.get("consultant_id") ?? "");
  if (!id) return;
  await supabase.from("consultants").update({ disponibilite_maj_le: new Date().toISOString() }).eq("id", id);
  revalidatePath("/suivi");
  revalidatePath(`/consultants/${id}`);
}
