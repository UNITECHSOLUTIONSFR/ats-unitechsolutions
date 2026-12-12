import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { RACINE, limitesDuCode } from "./limites-scan";

/**
 * Registre des limites (décision de l'utilisatrice du 12/12/2026) : toute limite chiffrée du code est inscrite dans
 * docs/limites.json avec son rôle et son statut (« validée » par elle, ou « à valider »). Une limite absente du registre
 * bloque la mise en ligne : on ne peut plus en ajouter une en silence.
 */
type Entree = { fichier: string; code: string; role: string; effet: string; statut: "validée" | "à valider" };
const registre: Entree[] = JSON.parse(readFileSync(path.join(RACINE, "docs/limites.json"), "utf8"));
const cle = (o: { fichier: string; code: string }) => `${o.fichier} | ${o.code}`;

describe("registre des limites", () => {
  it("chaque limite du code est inscrite au registre", () => {
    const connues = new Set(registre.map(cle));
    expect(limitesDuCode().filter((o) => !connues.has(cle(o))).map(cle)).toEqual([]);
  });
  it("chaque entrée du registre a un rôle et un statut", () => {
    expect(registre.filter((e) => !e.role || !["validée", "à valider"].includes(e.statut)).map(cle)).toEqual([]);
  });
});
