/**
 * Contrôle du CV Unitech (règle du 15/12/2026 : le CV du consultant est repris en entier, on ne change rien).
 * Chaque tâche en liste (ligne à puce ou numérotée) des parties « expériences » du CV d'origine doit se retrouver,
 * mot pour mot, dans les missions du Word. Les listes des autres parties (formations, compétences, langues, intérêts…)
 * ne sont pas des tâches et ne sont pas comptées.
 */

const PUCE = /^\s*(?:[-•▪●◦■□➢►✓✔*–]|\d{1,2}[.)])\s+(\S.*)$/;
const PERIODE = /(\d{1,2}\/\d{4}|\b(?:19|20)\d{2})\s*[-–—à]+\s*(\d{1,2}\/\d{4}|\b(?:19|20)\d{2}|aujourd|pr[ée]sent|now|ce jour|en cours)/i;
const TITRES_EXPERIENCE = /^(experiencesprofessionnelles?|experiences?|parcoursprofessionnel|professionalexperiences?|workexperiences?|employment|experiencesignificatives|missions)$/;
const TITRES_AUTRES = /^(formations?|parcoursscolaire|education|diplomes?|certifications?|competences(techniques)?|skills|langues|languages|(centresd)?interets|loisirs|hobbies|interests|references|profil|resume|summary|contact|outils|environnementtechnique)$/;

function cleTitre(ligne: string): string {
  return ligne.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
}

/** Texte comparable : minuscules, apostrophes et espaces harmonisés, ponctuation de fin retirée. */
export function normaliser(texte: string): string {
  return texte.normalize("NFKC").toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”«»]/g, '"').replace(/\s+/g, " ").trim().replace(/[\s.;,:]+$/, "");
}

/** Tâches en liste des parties « expériences » du CV d'origine, dans l'ordre. */
export function tachesDuCV(texte: string): string[] {
  const lignes = texte.split("\n");
  const aDesTitres = lignes.some((l) => l.trim().length < 60 && TITRES_EXPERIENCE.test(cleTitre(l)));
  // Sans titre « Expériences » reconnu, la zone commence à la première ligne d'en-tête datée (« 2019 – 2021 »).
  let dansExperiences = false;
  let dejaVu = false;
  const taches: string[] = [];
  for (const l of lignes) {
    const t = l.trim();
    if (!t) continue;
    const cle = cleTitre(t);
    if (t.length < 60 && TITRES_EXPERIENCE.test(cle)) { dansExperiences = dejaVu = true; continue; }
    if (t.length < 60 && TITRES_AUTRES.test(cle)) { dansExperiences = false; continue; }
    const puce = PUCE.exec(l);
    // Une ligne d'en-tête d'expérience (avec une période) ramène dans la zone, même après une autre partie.
    if (!puce && PERIODE.test(t) && (dejaVu || !aDesTitres)) dansExperiences = dejaVu = true;
    if (dansExperiences && puce) taches.push(puce[1].trim());
  }
  return taches;
}

/** Tâches du CV d'origine absentes des missions du Word (comparaison mot pour mot, après harmonisation des espaces). */
export function tachesManquantes(texteCV: string, missionsWord: string[]): string[] {
  const word = missionsWord.map(normaliser);
  const tout = word.join(" \n ");
  return tachesDuCV(texteCV).filter((tache) => {
    const n = normaliser(tache);
    return n.length > 0 && !tout.includes(n);
  });
}

/** Message affiché après la génération ; undefined si rien ne manque. */
export function messageControle(manquantes: string[]): string | undefined {
  if (!manquantes.length) return undefined;
  const liste = manquantes.map((t) => `« ${t} »`).join(" ; ");
  return `${manquantes.length} tâche${manquantes.length > 1 ? "s" : ""} du CV d'origine absente${manquantes.length > 1 ? "s" : ""} du Word : ${liste}.`;
}
