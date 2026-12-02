import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Sens unique entre modules (décision de l'utilisatrice du 02/12/2026) : un module n'appelle jamais un étage au-dessus du sien.
 * 1 Socle (base, accès, IA, règles métier) · 2 Données (consultants, tableau, CV) · 3 Traitements (matching, missions,
 * candidatures, recherche, tâches) · 4 Pilotage (accueil, santé, statistiques, cas à vérifier). Les écrans (src/app) sont
 * au-dessus de tout : aucun module de src/lib ne les importe. Ce test bloque toute mise en ligne qui casserait la règle.
 */
const ETAGES: Record<string, number> = {
  supabase: 1, acces: 1, "acces-admin": 1, ai: 1, metier: 1, reglages: 1, securite: 1, statuts: 1,
  consultants: 2, tableau: 2, import: 2, sharepoint: 2, "cv-unitech": 2, "analyse-cv": 2,
  matching: 3, missions: 3, trello: 3, emails: 3, relance: 3, recherche: 3, collective: 3, sync: 3,
  accueil: 4, entete: 4, admin: 4, statistiques: 4, alertes: 4, activite: 4, rgpd: 4, utilisateurs: 4, parametres: 4,
};
/** Exceptions connues, à corriger module par module (chantier du 02 au 09/12/2026). Une nouvelle exception est interdite. */
const EXCEPTIONS_CONNUES = new Set([
  "analyse-cv -> emails", // relecture des CV illisibles reçus par email : module « CV et documents », lundi 7/12
  "tableau -> sync", // fusion de deux lignes dans l'Excel : module « Tableau Excel », jeudi 3/12
]);

const LIB = path.resolve(__dirname, "../src/lib");
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((f) => {
    const p = path.join(dossier, f);
    return statSync(p).isDirectory() ? fichiers(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}
const moduleDe = (p: string) => path.relative(LIB, p).split(path.sep)[0].replace(/\.tsx?$/, "");

describe("architecture : sens unique entre modules", () => {
  const imports = fichiers(LIB).flatMap((p) => [...readFileSync(p, "utf8").matchAll(/["']@\/(lib|app)\/([a-z-]+)/g)].map((m) => ({ fichier: path.relative(LIB, p), de: moduleDe(p), type: m[1], vers: m[2] })));

  it("chaque module de src/lib a un étage", () => {
    const sansEtage = [...new Set(fichiers(LIB).map(moduleDe))].filter((m) => !(m in ETAGES));
    expect(sansEtage).toEqual([]);
  });

  it("aucun module n'appelle un étage au-dessus du sien (hors exceptions connues)", () => {
    const fautes = imports.filter((i) => i.type === "lib" && i.vers !== i.de && (ETAGES[i.vers] ?? 0) > (ETAGES[i.de] ?? 0) && !EXCEPTIONS_CONNUES.has(`${i.de} -> ${i.vers}`))
      .map((i) => `${i.fichier} -> ${i.vers}`);
    expect(fautes).toEqual([]);
  });

  it("aucun module de src/lib n'importe un écran", () => {
    expect(imports.filter((i) => i.type === "app").map((i) => i.fichier)).toEqual([]);
  });

  it("plus de boucle Consultants ↔ Tableau ni Consultants ↔ Matching", () => {
    const vers = (de: string, a: string) => imports.some((i) => i.de === de && i.vers === a);
    expect(vers("tableau", "consultants")).toBe(false);
    expect(vers("consultants", "matching")).toBe(false);
  });

  it("une seule version du matching : plus aucune trace des versions v2, hybride, v3 et v4", () => {
    const restes = fichiers(LIB).filter((p) => /matching\/(hybride|criteres|v3|v3-calcul|v3-ia|v3-reference|v4)\.ts$/.test(p));
    expect(restes).toEqual([]);
    const appels = fichiers(path.resolve(__dirname, "../src")).filter((p) => /matching\/(hybride|criteres|v3|v4)["']|matchingV[234]Actif/.test(readFileSync(p, "utf8")));
    expect(appels).toEqual([]);
  });
});
