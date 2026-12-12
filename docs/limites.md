# Registre des limites de l'outil

Règle de l'utilisatrice (12/12/2026) : aucune limite chiffrée sans son accord. Toutes les limites du code sont dans
`docs/limites.json` (fichier, ligne de code, rôle, effet, statut). Le test `tests/limites.test.ts` bloque la mise en ligne
si une limite apparaît dans le code sans être inscrite ici. Statut « à valider » : pas encore validée par elle.

Hors registre pour l'instant : les limites écrites dans les fonctions de la base (SQL).

## Résultat / coût (1)

- Matching : l'IA lit les 200 CV les plus proches par mission (décision du 02/12) — src/lib/matching/v5.ts

## IA / résultat (8)

- Texte d'un document envoyé à l'IA coupé à 30 000 caractères (fiche CV, mission, tri d'email…) ; le matching n'est plus coupé depuis le 07/12 — src/lib/ai/config.ts
- Réponse d'un consultant (relance) coupée à 4 000 caractères avant lecture IA — src/lib/ai/index.ts
- Adéquation CV ↔ mission : besoin coupé à 12 000 caractères, CV structuré à 15 000 — src/lib/ai/index.ts
- Message du recruteur coupé à 2 000 caractères avant lecture IA — src/lib/ai/index.ts
- Analyse approfondie : fiche de poste coupée à 8 000 caractères, CV à 14 000 — src/lib/ai/index.ts
- Matching : texte de la mission envoyé à l'IA coupé à 6 000 caractères — src/lib/matching/mission.ts
- Avis IA : 5 derniers CV lus au plus — src/lib/missions/avis.ts
- Carte Trello envoyée à l'IA coupée à 30 000 caractères — src/lib/trello/synchro.ts

## Résultat (17)

- Empreinte de sens d'une mission : texte coupé à 8 000 caractères — src/lib/ai/empreintes.ts
- Mission : 4 critères obligatoires au plus — src/lib/ai/schemas.ts
- Mission lue par l'IA : 20 compétences gardées au plus — src/lib/ai/schemas.ts
- Texte d'une pièce jointe d'email gardé sur 30 000 caractères — src/lib/emails/traitement.ts
- Ancien classement par compétences : 300 profils gardés — src/lib/matching/classement.ts
- Matching : profils affichés à partir de 31/100 — src/lib/matching/classement.ts
- Mission : 12 synonymes au plus par critère — src/lib/matching/mission.ts
- Ancienne empreinte d'exigences de mission : 6 synonymes et 1 200 caractères de besoin — src/lib/matching/mission.ts
- Mission : 4 compétences souhaitées gardées au plus — src/lib/matching/mission.ts
- Missions comparées à un consultant : les 30 plus récentes ouvertes — src/lib/matching/pour-consultant.ts
- Poids du sens dans l'ancien score de proximité — src/lib/matching/score.ts
- Recherche : 3 000 profils au plus passés au classement — src/lib/recherche/moteur.ts
- Recherche : 300 résultats au plus — src/lib/recherche/moteur.ts
- Relance : réponse comprise par l'IA avec confiance ≥ 0,6 appliquée — src/lib/relance/modele.ts
- CV lisible : au moins 200 caractères de texte — src/lib/sharepoint/config.ts
- Écran Consultants : 12 mots de recherche au plus — src/lib/tableau/modele.ts
- Rapprochement d'une carte Trello : 400 premiers caractères de la description — src/lib/trello/regles.ts

## Affichage / résultat (1)

- Fiche lue par l'IA : 12 compétences et 5 mots-clés gardés au plus — src/lib/ai/index.ts

## Résultat (statistiques) (6)

- Nombre maximum de lignes lues pour un calcul de statistiques (au-delà, chiffres incomplets) — src/lib/accueil/stats.ts, src/lib/activite/stats.ts, src/lib/admin/bilan.ts, src/lib/statistiques/calcul.ts
- Activité de l'équipe : nombre maximum de lignes lues — src/lib/activite/stats.ts

## Rythme (7)

- Lecture des CV : 30 au plus par passage — src/lib/analyse-cv/selection.ts
- Collective : 2 000 parcours au plus lus par passage — src/lib/collective/import.ts
- Collective : CV déposés dans SharePoint par paquets — src/lib/collective/import.ts
- CV Unitech : 200 PDF au plus vérifiés par passage — src/lib/cv-unitech/service.ts
- Fichiers d'emails anciens : 2 000 au plus par passage — src/lib/emails/fichiers-historique.ts
- CV illisibles : 200 alertes traitées au plus par passage — src/lib/emails/illisibles.ts
- Relance : 25 emails envoyés par minute au plus — src/lib/relance/envoi.ts

## Sécurité (2)

- Connexion : 7 jours au plus — src/lib/securite/session.ts
- Connexion : déconnexion après 3 jours sans activité — src/lib/securite/session.ts

## Affichage (55)

- Analyse : 3 points forts, 3 manques, 2 questions gardés au plus — src/lib/ai/index.ts
- CV à rattacher : 5 fiches proposées au plus — src/lib/consultants/actions.ts, src/lib/sync/cv.ts
- Fiche : 30 dernières notes de l'équipe montrées — src/lib/consultants/fiche.ts, src/lib/consultants/historique.ts
- Historique d'une fiche : 80 événements montrés — src/lib/consultants/historique.ts
- Fiche : 30 derniers emails montrés dans l'historique — src/lib/consultants/historique.ts
- Rattachement d'un CV : 50 fiches proposées au plus — src/lib/consultants/rattachement.ts
- Classement : 60 premières cartes vérifiées pour le Word — src/lib/matching/classement.ts
- Libellé d'une exigence de mission : 120 caractères — src/lib/matching/mission.ts
- Note de matching : résumé 600 caractères — src/lib/matching/notes.ts
- Note de matching : 10 critères affichés au plus — src/lib/matching/notes.ts
- Missions : 5 meilleurs profils montrés en aperçu — src/lib/matching/stockage.ts
- Matching : note ≥ 70 marquée « bon » ; raison gardée sur 300 caractères — src/lib/matching/v5.ts
- Mission urgente : date limite dans 2 jours ou moins — src/lib/missions/urgence.ts
- Recherche : 8 à 10 compétences montrées par profil — src/app/(app)/recherche/recherche.tsx, src/lib/recherche/moteur.ts
- Relance : 50 exemples de destinataires montrés — src/lib/relance/actions.ts
- Écran Consultants : 50 lignes par page — src/lib/tableau/page.ts
- Écran : nombre d'éléments ou longueur de texte affichés — src/app/(app)/aide/page.tsx, src/app/(app)/alertes/fusion/page.tsx, src/app/(app)/alertes/page.tsx, src/app/(app)/consultants/[id]/page.tsx, src/app/(app)/consultants/nouveau/formulaire.tsx, src/app/(app)/emails/page.tsx, src/app/(app)/missions/[id]/export/route.ts, src/app/(app)/missions/liste.tsx, src/app/(app)/missions/page.tsx, src/app/(app)/page.tsx, src/app/(app)/parametres/emails/page.tsx, src/app/(app)/parametres/rgpd/page.tsx, src/app/(app)/parametres/sante/page.tsx, src/app/(app)/parametres/synchronisations/page.tsx, src/app/(app)/recherche/page.tsx, src/app/(app)/tableau/export/route.ts, src/app/api/activite/recherche/route.ts, src/app/api/consultants/doublons/route.ts, src/app/api/consultants/recherche-cv/route.ts, src/app/api/consultants/valeurs/route.ts, src/app/api/mesures/route.ts, src/app/api/recherche-rapide/route.ts

## Saisie (20)

- Longueur maximale d'un champ saisi par l'équipe — src/lib/admin/actions.ts, src/lib/alertes/actions.ts, src/lib/consultants/actions.ts, src/lib/consultants/enregistrement.ts, src/lib/missions/actions.ts, src/lib/relance/actions.ts
- Compétences saisies sur une fiche : nombre et longueur maximum — src/lib/consultants/actions.ts
- Écran Consultants : taille maximale d'un filtre, d'une recherche ou d'un tri — src/app/(app)/mesure-vitesse.tsx, src/app/(app)/missions/liste.tsx, src/lib/matching/classement.ts, src/lib/tableau/page.ts

## Aucun (83)

- Lecture d'une seule ligne (vérifier qu'une donnée existe) — src/app/(app)/consultants/[id]/blocs-mission.tsx, src/app/(app)/consultants/[id]/page.tsx, src/app/(app)/missions/page.tsx, src/app/(app)/parametres/analyse-cv/page.tsx, src/app/(app)/parametres/sante/page.tsx, src/app/api/eveil/route.ts, src/lib/acces.ts, src/lib/analyse-cv/coeur.ts, src/lib/consultants/actions.ts, src/lib/consultants/apercu-cv.ts, src/lib/consultants/cv-arriere-plan.ts, src/lib/consultants/fiche.ts, src/lib/cv-unitech/service.ts, src/lib/emails/traitement.ts, src/lib/matching/mission.ts, src/lib/matching/stockage.ts, src/lib/relance/reponses.ts, src/lib/sync/cv.ts, src/lib/sync/taches.ts, src/lib/tableau/projection.ts
- Longueur d'un message d'erreur ou de journal — src/app/(app)/consultants/[id]/page.tsx, src/app/(app)/parametres/import/formulaire.tsx, src/app/(app)/parametres/trello/page.tsx, src/lib/ai/empreintes.ts, src/lib/analyse-cv/coeur.ts, src/lib/collective/import.ts, src/lib/consultants/propagation.ts, src/lib/cv-unitech/actions.ts, src/lib/cv-unitech/service.ts, src/lib/emails/actions.ts, src/lib/emails/fichiers-historique.ts, src/lib/matching/stockage.ts, src/lib/recherche/actions.ts, src/lib/relance/envoi.ts, src/lib/sharepoint/graph.ts, src/lib/sync/fusion-lignes.ts, src/lib/sync/resume.ts, src/lib/trello/client.ts, src/lib/trello/synchro.ts
- Longueur d'un texte gardé au journal — src/lib/consultants/actions.ts, src/lib/consultants/cv-joint.ts, src/lib/recherche/actions.ts
- Mise en forme ou comparaison de texte (pas une limite) — src/lib/cv-unitech/generation.ts, src/lib/cv-unitech/service.ts, src/lib/metier/trigramme.ts, src/lib/sharepoint/rapprochement.ts, src/lib/utilisateurs/actions.ts
- Date (format) — src/lib/metier/periode.ts, src/lib/relance/modele.ts, src/lib/sharepoint/depot.ts, src/lib/tableau/hors-excel.ts, src/lib/trello/synchro.ts
- Trigramme ou initiale — src/app/(app)/menu-lateral.tsx, src/app/(app)/parametres/page.tsx, src/lib/sync/cv.ts
- Tâches : 5 dernières exécutions lues pour éviter un doublon — src/lib/sync/taches.ts
- Trello : date limite lue dans une ligne de 120 caractères — src/lib/trello/regles.ts
