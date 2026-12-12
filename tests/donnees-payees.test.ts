import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Protection des données déjà payées (décision de l'utilisatrice du 12/12/2026) : aucun code ne doit effacer ce que l'IA a
 * déjà produit et qui a été payé (notes de matching, fiches lues, découpages, avis, dépenses). Effacer ces données oblige
 * à repayer. Ce test bloque la mise en ligne si du code (application, scripts, nouvelles migrations) efface ces tables.
 * Seule exception : la suppression d'une personne (RGPD), qui efface ses données par cascade, avec sauvegarde.
 */
const RACINE = path.resolve(__dirname, "..");
export const TABLES_PAYEES = ["notes_v3", "ai_usage", "avis_matching", "avis_ia", "profils", "dossiers_cv", "experiences_cv", "jugements_reference", "cache_recherches"];
/** Migrations déjà passées avant la règle : historique, non relu. */
const MIGRATIONS_DEPUIS = "20261212";

function fichiers(dossier: string, extensions: RegExp): string[] {
  try {
    return readdirSync(dossier).flatMap((f) => {
      const p = path.join(dossier, f);
      return statSync(p).isDirectory() ? (f === "node_modules" ? [] : fichiers(p, extensions)) : extensions.test(f) && !/\.test\./.test(f) ? [p] : [];
    });
  } catch { return []; }
}

export function effacementsDuCode(textes: { fichier: string; contenu: string }[]): string[] {
  const fautes: string[] = [];
  const t = TABLES_PAYEES.join("|");
  for (const { fichier, contenu } of textes) {
    const plat = contenu.replace(/\s+/g, " ");
    for (const m of plat.matchAll(new RegExp(`\\.from\\(["'\`](${t})["'\`]\\)`, "g"))) {
      const suite = plat.slice(m.index! + m[0].length).split(";")[0];
      if (/^\s*(\.\w+\([^)]*\)\s*)*\.delete\(/.test(suite) || /^\s*\.delete\(/.test(suite)) fautes.push(`${fichier} : effacement de ${m[1]}`);
    }
    for (const m of plat.matchAll(new RegExp(`\\b(delete\\s+from|truncate(\\s+table)?|drop\\s+table(\\s+if\\s+exists)?)\\s+(public\\.)?(${t})\\b`, "gi"))) {
      fautes.push(`${fichier} : ${m[0]}`);
    }
  }
  return fautes;
}

describe("données payées jamais effacées", () => {
  it("aucun code de l'application ni script n'efface une table payée", () => {
    const code = [...fichiers(path.join(RACINE, "src"), /\.(ts|tsx|sql)$/), ...fichiers(path.join(RACINE, "scripts"), /\.(ts|js|cjs|mjs|py|sh|sql)$/)];
    const migrations = fichiers(path.join(RACINE, "supabase/migrations"), /\.sql$/).filter((p) => path.basename(p) >= MIGRATIONS_DEPUIS);
    const textes = [...code, ...migrations].map((p) => ({ fichier: path.relative(RACINE, p), contenu: readFileSync(p, "utf8") }));
    expect(effacementsDuCode(textes)).toEqual([]);
  });

  it("le contrôle repère bien un effacement", () => {
    expect(effacementsDuCode([{ fichier: "x.ts", contenu: 'await supabase.from("notes_v3")\n  .delete().eq("mission_id", id);' }])).toHaveLength(1);
    expect(effacementsDuCode([{ fichier: "x.sql", contenu: "delete from public.ai_usage where true;" }])).toHaveLength(1);
    expect(effacementsDuCode([{ fichier: "x.ts", contenu: 'await supabase.from("notes_v3").upsert(lignes);' }])).toHaveLength(0);
  });
});
