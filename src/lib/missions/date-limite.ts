/**
 * Date limite pour positionner quelqu'un sur une mission (règle de l'utilisatrice du 29/11/2026) : lue dans la description
 * Trello (« Date limite de réponse : 02/12/2026 », « Deadline réponse : 03/12 à 18h ») ; sans année, l'année qui place la
 * date au plus près de la réception de la mission.
 */
export function lireDateLimite(texte: string | null | undefined, recueLe: Date = new Date()): string | null {
  const m = /(?:date\s+limite(?:\s+de\s+(?:r[ée]ponse|soumission|positionnement))?|deadline(?:\s+r[ée]ponse)?|r[ée]ponse\s+attendue(?:\s+avant)?)\s*(?:le\s*)?[:\-–]?\s*\**\s*(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?/i.exec(texte ?? "");
  if (!m) return null;
  const jour = Number(m[1]), mois = Number(m[2]);
  if (jour < 1 || jour > 31 || mois < 1 || mois > 12) return null;
  let annee = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : recueLe.getUTCFullYear();
  if (!m[3]) {
    const ecart = (a: number) => Math.abs(Date.UTC(a, mois - 1, jour) - recueLe.getTime());
    annee = [annee - 1, annee, annee + 1].reduce((x, y) => (ecart(y) < ecart(x) ? y : x));
  }
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (d.getUTCDate() !== jour) return null;
  return d.toISOString().slice(0, 10);
}
