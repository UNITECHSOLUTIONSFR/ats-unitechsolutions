import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Ajoute des cases à écrire dans l'Excel cette nuit, en remplaçant la valeur actuelle de l'Excel. */
export async function noterPourExcel(supabase: SupabaseClient, consultantId: string, cellules: Record<string, string>): Promise<void> {
  if (!Object.keys(cellules).length) return;
  const { data } = await supabase.from("consultants").select("excel_maj_en_attente").eq("id", consultantId).maybeSingle();
  const attente = ((data?.excel_maj_en_attente ?? {}) as { cellules?: Record<string, string>; ecraser?: string[] });
  await supabase.from("consultants").update({
    excel_maj_en_attente: {
      ...attente,
      cellules: { ...(attente.cellules ?? {}), ...cellules },
      ecraser: [...new Set([...(attente.ecraser ?? []), ...Object.keys(cellules)])],
    },
  }).eq("id", consultantId);
}
