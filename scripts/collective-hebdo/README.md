# Import hebdomadaire Collective (règle du 02/12/2026)

**Règle de l'utilisatrice** : chaque **samedi à 6 h** (heure de Paris), récupérer toutes les candidatures des offres
Collective **créées dans la semaine** (offres créées à partir du 1er décembre 2026, jamais avant), et les ajouter à l'outil
**sans doublon**. Rien d'autre : aucune action Collective en semaine, aucune ancienne offre.

## Règles (ne jamais s'en écarter)
- Rien n'est jamais écrit dans Collective (ni message, ni note, ni liste, ni statut).
- `get_talent_contacts` toujours avec le `jobId` de l'offre (gratuit pour les candidats), **jamais** `confirm=true`.
- Au plus 1 700 `get_application` par jour UTC (limite Collective : 2 000 profils ouverts par jour).
- Pas de doublon : une candidature déjà présente (`imports_collective`, documents, sauvegardes de suppression) est sautée ;
  une personne déjà connue (même email, puis même téléphone) est **rattachée** à sa fiche, jamais recréée.
- Pas de fiche sans CV ni sans coordonnées ; consultants « proposés par une société » ignorés ; numéros factices retirés.
- Au moindre refus d'accès ou blocage de Collective : **s'arrêter** et prévenir l'utilisatrice (pas de nouvel essai en boucle).

## Étapes (pour chaque offre de la semaine)
1. `list_jobs` : garder les offres dont la date de création est dans la semaine écoulée (et ≥ 2026-12-01).
2. `list_job_applicants` (jobId) : relever les `Application ID`. Sauter celles déjà connues :
   `bash q.sh "select application_id from imports_collective where application_id in (...)"`.
3. `get_application` par paquets de 10, `fields: ["cv", "title", "location"]` → enregistrer la réponse dans un fichier.
4. `get_talent_contacts` (jobId, talentIds du paquet) → enregistrer la réponse dans un fichier.
5. `python3 -I prep.py <réponse get_application> <réponse contacts> <dossier>/lot` → `lot.json` + `lot-contacts.json`.
6. Essai sans écriture : `npx tsx scripts/collective-hebdo/importer.ts <dossier>/lot.json <dossier>/lot-contacts.json`
   (affiche « NOUVELLE FICHE » / « EXISTE → … » / « ignoré … »), vérifier, puis la même commande avec `ecrire` à la fin.
7. Après toutes les offres : le traitement du serveur (téléchargement des CV, dépôt SharePoint, lecture IA en lot)
   est fait par la tâche `collective` (`select public.lancer_tache_planifiee('collective')`, à relancer jusqu'à file vide).
8. Compte rendu à l'utilisatrice : offres lues, candidatures importées, fiches créées, rattachées, ignorées.

Coût estimé (02/12/2026, 3 à 5 missions par jour) : IA ≈ 1 $/mois, calcul Vercel ≈ 1 h/mois, 0 crédit Collective.
