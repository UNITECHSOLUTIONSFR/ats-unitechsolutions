// Import hebdomadaire des candidats Collective (règle du 02/12/2026 ; mêmes règles que les nuits du 30/11, règles du 29/11/2026 : pas de fiche sans coordonnées ni sans CV, candidatures supprimées jamais réimportées, lecture IA prévue) : une fiche par personne, jamais de doublon (email puis téléphone).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { normaliserEmail } from "../../src/lib/metier/dedoublonnage";
import { normaliserTelephone } from "../../src/lib/metier/telephone";
import { calculerTrigramme } from "../../src/lib/metier/trigramme";
const S = __dirname;
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const q = (sql: string) => { for (let i = 0; ; i++) { let t: string; try { t = execFileSync("bash", [`${S}/q.sh`, sql], { maxBuffer: 1 << 26 }).toString(); } catch { if (i > 10) throw new Error("base injoignable"); pause(10000); continue; } if (!t.startsWith("<") || i > 10) { pause(250); const r = JSON.parse(t); if (!Array.isArray(r)) throw new Error(JSON.stringify(r).slice(0, 300)); return r; } pause(20000); } };
const lit = (v: string | null | undefined) => v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`;
const ACTEUR = "db7f1a37-f71c-4aa2-98f8-30cd67874ca4";
const lot = JSON.parse(readFileSync(process.argv[2], "utf8")) as { score_collective?: number | null; application_id: string; job: string; talent_id: string; nom_complet: string; titre: string | null; lieu: string | null; cv_lien: string | null; cv_texte: string | null }[];
const contacts = JSON.parse(readFileSync(process.argv[3], "utf8")) as Record<string, { emails: string[]; tels: string[] }>;
const ecrire = process.argv[4] === "ecrire";
for (const c of lot) {
  const cle = `collective:${c.application_id}`;
  if (q(`select 1 from documents where sharepoint_item_id=${lit(cle)} union all select 1 from imports_collective where application_id=${lit(c.application_id)} union all select 1 from sauvegarde_suppression_collective s, jsonb_array_elements(s.imports) i where i->>'application_id'=${lit(c.application_id)}`).length) { console.log("déjà importé ou supprimé :", c.nom_complet); continue; }
  if (!c.cv_lien) { console.log("ignoré (pas de CV) :", c.nom_complet); continue; }
  // Coordonnées : celles partagées par la candidature quand on les a, sinon celles écrites dans le CV.
  const duCV = (t: string) => ({
    emails: [...new Set((t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).map((e) => e.toLowerCase()))].slice(0, 2),
    tels: [...new Set((t.match(/(?:\+33\s?|0033\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g) ?? []))].slice(0, 2),
  });
  const k = contacts[c.talent_id] ?? duCV(c.cv_texte ?? "");
  // Consultant proposé par une société (Collective donne les coordonnées de la société) : pas de coordonnées personnelles.
  if ((k as { societe?: boolean }).societe) { console.log("ignoré (proposé par une société) :", c.nom_complet); continue; }
  const emails = k.emails.map((e) => normaliserEmail(e)).filter((e): e is string => !!e);
  const tels = k.tels.map((t) => normaliserTelephone(t).e164).filter((t): t is string => !!t);
  const conds = [emails.length ? `email in (${emails.map(lit).join(",")}) or email_2 in (${emails.map(lit).join(",")})` : "", tels.length ? `telephone_e164 in (${tels.map(lit).join(",")})` : ""].filter(Boolean).join(" or ");
  if (!emails.length && !tels.length) { console.log("ignoré (sans coordonnées) :", c.nom_complet); continue; }
  const deja = conds ? q(`select id, prenom, nom from consultants where ${conds} limit 2`) : [];
  let nomComplet = c.nom_complet.trim();
  const premiere = (c.cv_texte ?? "").split("\n")[0]?.trim() ?? "";
  if (/\s[A-Z]\.$/.test(nomComplet) && premiere.toLowerCase().startsWith(nomComplet.split(/\s+/)[0].toLowerCase()) && premiere.length < 60) nomComplet = premiere;
  const [prenom, ...reste] = nomComplet.split(/\s+/);
  const nom = reste.join(" ") || "—";
  const note = `Candidature Collective : ${c.job}${(c as { score_collective?: number | null }).score_collective != null ? ` (note IA Collective ${(c as { score_collective?: number }).score_collective}/100)` : ""}`;
  if (!ecrire) { console.log(deja.length ? `EXISTE → ${deja[0].prenom} ${deja[0].nom}` : "NOUVELLE FICHE", "|", c.nom_complet, "|", c.job); continue; }
  let id: string;
  if (deja.length) {
    id = deja[0].id;
    q(`insert into consultants_historique (consultant_id, source, par, modifications) values ('${id}', 'interface', '${ACTEUR}', ${lit(JSON.stringify({ candidature_collective: { avant: null, apres: c.job } }))}::jsonb) returning 1`);
  } else {
    const r = q(`insert into consultants (prenom, nom, trigramme, email, telephone_e164, intitule_poste, localisation, notes, source, statut)
      values (${lit(prenom)}, ${lit(nom)}, ${lit(calculerTrigramme(prenom, nom))}, ${lit(emails[0] ?? null)}, ${lit(tels[0] ?? null)}, ${lit(c.titre)}, ${lit(c.lieu)}, ${lit(note)}, 'api', 'candidat') returning id`);
    id = r[0].id;
  }
  // CV : passé par le circuit normal d'un CV (file d'attente traitée par le serveur), jamais écrit ici en texte seul.
  if (c.cv_lien) q(`insert into imports_collective (application_id, consultant_id, cv_lien, nom_fichier, offre, lecture_ia) values (${lit(c.application_id)}, '${id}', ${lit(c.cv_lien)}, ${lit(`CV Collective - ${nomComplet}.pdf`)}, ${lit(c.job)}, true) on conflict (application_id) do nothing returning 1`);
  q(`insert into journal_acces (utilisateur_id, action, consultant_id, details) values ('${ACTEUR}', ${deja.length ? "'modification'" : "'creation'"}, '${id}', ${lit(JSON.stringify({ source: "collective", offre: c.job, application_id: c.application_id }))}::jsonb) returning 1`);
  console.log(deja.length ? "rattaché à la fiche existante" : "fiche créée", "|", c.nom_complet, "|", c.job);
}
