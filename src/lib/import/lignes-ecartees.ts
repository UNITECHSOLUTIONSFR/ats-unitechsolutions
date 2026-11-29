import type { SupabaseClient } from "@supabase/supabase-js";

/** Contenus de lignes Excel écartées de l'outil (décision 3B du 29/11/2026) : ni fiche, ni ligne dans la liste Consultants. */
export async function lireLignesEcartees(supabase: SupabaseClient): Promise<Set<string>> {
  const cles = new Set<string>();
  try {
    for (let i = 0; ; i += 1000) {
      const { data, error } = await supabase.from("lignes_excel_ecartees").select("cle").range(i, i + 999);
      if (error) return cles; // table absente (base de test) : rien n'est écarté
      for (const d of data ?? []) cles.add(d.cle as string);
      if (!data || data.length < 1000) break;
    }
  } catch { /* base de test sans cette table : rien n'est écarté */ }
  return cles;
}
