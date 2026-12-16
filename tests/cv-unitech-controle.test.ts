import { describe, expect, it } from "vitest";
import { messageControle, tachesDuCV, tachesManquantes } from "@/lib/cv-unitech/controle";

// CV d'exemple construit comme les vrais (titres espacés, expériences coupées par une autre partie, tâche sur deux lignes).
const CV = [
  "P A R C O U R S S C O L A I R E",
  "• 2018 : Mastère en Cybersécurité",
  "E X P E R I E N C E S P R O F E S S I O N N E L L E S",
  "Freelance, France 03/2025 – Aujourd’hui",
  "Mission : Sécurisation des migrations cloud",
  "• Conception d’architectures de sécurité (IAM, Zero Trust,",
  "Cloud, réseau).",
  "• Pilotage de projets d’intégration sécurité.",
  "• Pilotage de projets d’intégration sécurité.",
  "C E R T I F I C A T I O N S",
  "• 2024 : Azure AZ500",
  "Client ENGIE – Consultante 02/2020 - 09/2022",
  "• Gestion du référentiel LDAP.",
  "C O M P É T E N C E S",
  "• Réseau : OSI, TCP/IP",
  "L A N G U E S",
  "• Anglais : courant",
].join("\n");

describe("contrôle du CV Unitech (CV repris en entier)", () => {
  it("ne prend que les tâches des expériences, même après une autre partie, doublons compris", () => {
    expect(tachesDuCV(CV)).toEqual([
      "Conception d’architectures de sécurité (IAM, Zero Trust,",
      "Pilotage de projets d’intégration sécurité.",
      "Pilotage de projets d’intégration sécurité.",
      "Gestion du référentiel LDAP.",
    ]);
  });
  it("rien ne manque quand le Word recopie les tâches (ligne coupée remise sur une seule)", () => {
    const word = ["Conception d'architectures de sécurité (IAM, Zero Trust, Cloud, réseau).", "Pilotage de projets d’intégration sécurité", "Pilotage de projets d’intégration sécurité.", "Gestion du référentiel LDAP."];
    expect(tachesManquantes(CV, word)).toEqual([]);
    expect(messageControle([])).toBeUndefined();
  });
  it("liste exactement les tâches absentes ou réécrites", () => {
    const word = ["Concevoir des architectures de sécurité.", "Pilotage de projets d’intégration sécurité."];
    const manquantes = tachesManquantes(CV, word);
    expect(manquantes).toEqual(["Conception d’architectures de sécurité (IAM, Zero Trust,", "Gestion du référentiel LDAP."]);
    expect(messageControle(manquantes)).toContain("2 tâches du CV d'origine absentes du Word");
  });
  it("CV sans titre « Expériences » : la zone commence à la première période", () => {
    expect(tachesDuCV("Profil\n- Curieux\nACME 2019 – 2021\n- Développer l'API\nLangues\n- Anglais")).toEqual(["Développer l'API"]);
  });
});
