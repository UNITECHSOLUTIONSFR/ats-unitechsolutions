import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Repère dans le code toutes les limites chiffrées (coupe de texte, nombre maximum de lignes lues, seuils déclarés en
 * constantes). Règle de l'utilisatrice du 12/12/2026 : aucune limite sans son accord ; chacune est inscrite dans
 * docs/limites.json. Le formatage de date (toISOString().slice(0, 10)) n'est pas une limite et n'est pas relevé.
 */
export const RACINE = path.resolve(__dirname, "..");
const MOTIF = /\.slice\(0, ?[0-9_]+\)|\.limit\([0-9_]+\)|substring\(0, ?[0-9_]+\)|export const [A-Z0-9_]+ = [0-9_.]+;/;

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((f) => {
    const p = path.join(dossier, f);
    return statSync(p).isDirectory() ? fichiers(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}

export type Occurrence = { fichier: string; code: string };
export const normaliser = (ligne: string) => ligne.trim().replace(/\s+/g, " ");

export function limitesDuCode(): Occurrence[] {
  const out: Occurrence[] = [];
  for (const dossier of ["src/lib", "src/app"]) {
    for (const p of fichiers(path.join(RACINE, dossier))) {
      for (const ligne of readFileSync(p, "utf8").split("\n")) {
        const sansDates = ligne.replace(/toISOString\(\)\.slice\(0, ?10\)/g, "");
        if (MOTIF.test(sansDates)) out.push({ fichier: path.relative(RACINE, p).split(path.sep).join("/"), code: normaliser(ligne) });
      }
    }
  }
  return out;
}
