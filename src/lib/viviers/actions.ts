"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigerUtilisateur } from "@/lib/acces";
import { nomVivier } from "./regles";

const rafraichir = (consultantId?: string) => { revalidatePath("/viviers", "layout"); if (consultantId) revalidatePath(`/consultants/${consultantId}`); };

/** Crée un vivier vide (écran Viviers). Un nom déjà pris est refusé. */
export async function creerVivier(formData: FormData): Promise<{ ok: boolean; message?: string }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const nom = nomVivier(String(formData.get("nom") ?? ""));
  if (!nom) return { ok: false, message: "Donnez un nom (80 caractères au plus)." };
  const { error } = await supabase.from("viviers").insert({ nom, cree_par: utilisateur.id });
  rafraichir();
  return error ? { ok: false, message: error.code === "23505" ? "Ce nom existe déjà." : "Vivier non créé." } : { ok: true };
}

/** Ajoute une fiche à un vivier existant, ou à un nouveau vivier créé avec le nom saisi (depuis la fiche). */
export async function ajouterAuVivier(formData: FormData): Promise<{ ok: boolean; message?: string }> {
  const { utilisateur, supabase } = await exigerUtilisateur();
  const consultantId = String(formData.get("consultant_id") ?? "");
  let vivierId = String(formData.get("vivier_id") ?? "");
  if (!consultantId) return { ok: false };
  if (!vivierId) {
    const nom = nomVivier(String(formData.get("nom") ?? ""));
    if (!nom) return { ok: false, message: "Choisissez un vivier ou donnez un nom." };
    const { data: existant } = await supabase.from("viviers").select("id").eq("nom", nom).maybeSingle();
    if (existant) vivierId = existant.id;
    else {
      const { data: cree, error } = await supabase.from("viviers").insert({ nom, cree_par: utilisateur.id }).select("id").single();
      if (error || !cree) return { ok: false, message: "Vivier non créé." };
      vivierId = cree.id;
    }
  }
  const { error } = await supabase.from("viviers_consultants").upsert({ vivier_id: vivierId, consultant_id: consultantId, ajoute_par: utilisateur.id }, { onConflict: "vivier_id,consultant_id", ignoreDuplicates: true });
  rafraichir(consultantId);
  return error ? { ok: false, message: "Ajout non enregistré." } : { ok: true };
}

/** Retire une fiche d'un vivier (la fiche elle-même n'est pas touchée). */
export async function retirerDuVivier(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  const consultantId = String(formData.get("consultant_id") ?? "");
  await supabase.from("viviers_consultants").delete().eq("vivier_id", String(formData.get("vivier_id"))).eq("consultant_id", consultantId);
  rafraichir(consultantId);
}

/** Renomme un vivier. */
export async function renommerVivier(formData: FormData): Promise<{ ok: boolean; message?: string }> {
  const { supabase } = await exigerUtilisateur();
  const nom = nomVivier(String(formData.get("nom") ?? ""));
  if (!nom) return { ok: false, message: "Donnez un nom (80 caractères au plus)." };
  const { error } = await supabase.from("viviers").update({ nom }).eq("id", String(formData.get("vivier_id")));
  rafraichir();
  return error ? { ok: false, message: error.code === "23505" ? "Ce nom existe déjà." : "Nom non enregistré." } : { ok: true };
}

/** Supprime un vivier (son créateur ou un administrateur) : les fiches ne sont jamais supprimées. */
export async function supprimerVivier(formData: FormData) {
  const { supabase } = await exigerUtilisateur();
  await supabase.from("viviers").delete().eq("id", String(formData.get("vivier_id")));
  rafraichir();
  redirect("/viviers");
}
