# SUIVI.md — Avancement du projet ATS Unitech Solution

Dernière mise à jour : 9 novembre 2026

## Où on en est (10 novembre 2026)
Toutes les tâches réalisables sans action de l'utilisatrice sont **terminées et en ligne**. Restent en attente : les actions listées ci-dessous (« En attente de l'utilisatrice »).

## Plan des 13 étapes

| # | Étape | Statut | Jalon |
|---|---|---|---|
| 0 | Cadrage | ✅ Terminé | |
| 1 | Préparation des comptes | ✅ Terminé (GitHub, Vercel, Supabase Londres, Anthropic, Entra) | |
| 2 | Squelette en ligne | ✅ En ligne, connexion par lien magique | |
| 3 | Base de données | ✅ 18 tables, RLS partout, testée | |
| 4 | Import du fichier Excel | ✅ 3 897 fiches, tableau de suivi (vues par domaine), corrections emails, doublons supprimés | |
| 5 | Connexion SharePoint + association Word ↔ PDF | ✅ Lecture seule ; 501 associations puis synchro de nuit | Jalon A : **validé** (association par nom de fichier acceptée) |
| 6 | Structuration IA | ✅ Haiku 5.5 en lot ; 323 CV analysés pour 0,17 $ | Jalon B : **validé de fait** (Haiku retenu) |
| 7 | Analyse de tous les CV | ✅ Lancée ; le reste est repris chaque nuit | |
| 8 | Interface + administration + export Excel | ✅ Écran Consultants (panneau de fiche), CV SharePoint, cas à vérifier, coûts et réglages, synchronisations | |
| 9 | Matching des missions | ✅ En ligne | **Jalon C : en attente** (3 missions passées à fournir) |
| 10 | Synchronisations de nuit + rapport du matin | ✅ Excel (l'Excel fait foi), CV SharePoint, emails ; rapport sur l'accueil | |
| 11 | Candidatures par email | ✅ Boîte ATS Candidatures, relève horaire ; historique à copier | |
| 12 | Sécurité et RGPD | ✅ Export, effacement, purge 24 mois ; mention et registre rédigés (`RGPD.md`) | **Jalon D : en attente** de validation |
| 13 | Mise en service | 🟡 Guides prêts (`GUIDE_EXPLOITATION.md`, `GUIDE_UTILISATEUR.md`) ; reste : test de restauration, invitation de l'équipe | |

## Point du 10/11/2026 (refonte et vitesse)
- **Fait** : style « verre » sur tous les écrans, nouvelle page de connexion, accueil (missions ouvertes + 3 meilleurs profils, nouvelles fiches, cas à vérifier), fiche latérale (actions rapides, « Proposer sur une mission »), recherche par compétence (« java paris »), page Aide, message d'invitation (`INVITATION_EQUIPE.md`), largeurs de colonnes et bouton « + » d'actions. Vitesse : session vérifiée localement et une seule fois par page, lectures en parallèle, onglets Domaine sans rechargement, recherche indexée, écran de chargement immédiat.
- **Corrigé** : doublons de la synchro Excel (57 fusionnés, ligne déplacée/modifiée désormais reconnue) ; CV comptés « modifiés » à chaque synchro (format de date) ; logo invisible sur la page de connexion.
- **Reprise de l'historique** du groupe recrutement@ (3 mois, droit Group.Read.All temporaire) : en cours. **Ensuite : retirer Group.Read.All dans Entra.**
- **À rappeler plus tard** : dépôt dans SharePoint (dossier métier) des CV reçus par email (nécessite l'accord pour écrire dans SharePoint).
- **Proposés, pas encore lancés** : tri des alertes, relance automatique des synchronisations (planificateur externe), test de l'écran avec un compte recruteur.

- **Responsable de mission** (en ligne) : colonne `missions.responsable_id`, assignation réservée aux admins (vérifiée aussi par la base), « Mes missions » par défaut (miennes + à assigner) dans Missions et sur le tableau de bord, filtre « Toutes les missions ». Décision (10/11) : une nouvelle mission est donnée d'office à la personne qui la crée.

- **Vitesse (10/11)** : classement d'une mission 15× plus rapide (1,5 s → 0,1 s, migration 15 appliquée), tableau de bord affiché sans attendre les classements, écrans déjà vus réaffichés immédiatement (2 min), fiche servie par une lecture directe et préchargée au survol.
- **Module Email** (menu « Emails », admins) : sélection par fonction/compétence, disponibilité, statut ; modèles ; email « Disponibilité » (réponses appliquées automatiquement à la fiche, au tableau et à l'Excel) ou « libre » ; préparation puis lancement par l'admin. Tables créées (migrations 14 et 17). **Envoi réel coupé** tant qu'Exchange n'est pas branché (`EMAILS_ENVOI_ACTIF`).

- **14 améliorations (10/11, après-midi)** : double authentification (Paramètres → Double authentification, exigée une fois activée) ; journal d'accès consultable ; comparaison et fusion des doublons (migration 18) ; recherche dans le texte des CV (migration 19) ; « À relancer » et « profils à 80+ à appeler » sur le tableau de bord ; filtres rapides Consultants ; shortlist client et export Excel d'une mission ; historique de la fiche en frise ; bilan de santé ; version téléphone ; tests (147) ; documentation (guides mis à jour + `docs/presentation-fonctionnelle.html`).

- **Durée des connexions (10/11)** : 7 jours maximum depuis la connexion, 3 jours sans activité ; appliqué par l'outil (réglage Supabase refusé : non inclus dans la formule).

- **7 améliorations (10/11, soir)** : notes rapides de l'équipe sur les fiches (migration 20) ; « Nouveaux profils pour vos missions » sur le tableau de bord ; sauvegarde Excel hebdomadaire dans SharePoint (lundi) ; statistiques ; lecture des CV scannés par l'IA et des vieux .doc par Microsoft ; **CV Unitech** (Word + PDF anonymisé au modèle Unitech, adéquation à la mission, gabarit `src/lib/cv-unitech/gabarit-unitech.docx` sans donnée personnelle, migration 21) ; dépôt automatique des CV email après validation du rendu (réglage `cv_unitech_depot_metier`, mode essai par défaut).

## En attente de l'utilisatrice
1. Copier l'historique des emails (2-3 semaines) du groupe recrutement dans la boîte ATS Candidatures, puis Paramètres → Candidatures email → « Traiter les nouveaux emails » (relancer tant qu'il en reste).
2. Jalon C : 3 missions passées avec les bons profils.
3. Jalon D : valider `RGPD.md` (mention, registre) et compléter l'adresse de contact RGPD ; ajouter la mention à la réponse automatique de recrutement@.
4. Test de restauration de sauvegarde (procédure dans `GUIDE_EXPLOITATION.md` § 7) et invitation de l'équipe.
5. Bascule de fin de transition : décider la date où l'ATS devient la seule référence (la synchronisation Excel sera alors arrêtée).

## Changement de périmètre (6 novembre 2026, à la demande de l'utilisatrice)
- **V1** = import du fichier Excel et des CV SharePoint, synchronisation de nuit, saisie manuelle d'une mission et matching avec les CV existants, interface, sécurité, mise en service.
- **Phase 2** = liaison automatique avec `recrutement@unitechsolutions.fr` (ancienne étape 11).
- Conséquences : l'application Microsoft n'a besoin que de la **lecture** sur SharePoint en V1 (droit d'écriture ajouté en phase 2) ; aucun réglage Exchange/PowerShell en V1 ; le code garde une fonction d'ingestion unique pour accueillir les emails ensuite.

## Journal des étapes
### Étape 0 — Cadrage (6 novembre 2026)
- **Fait** : BRIEF.md, CLAUDE.md, SUIVI.md, GUIDE_PREPARATION.md ; tarifs et identifiants des modèles vérifiés dans la documentation officielle Anthropic.
- **Testé** : rien à tester (aucun code).
- **Ensuite** : tu suis le guide de préparation ; je vérifie chaque point puis je démarre l'étape 1.

### Étape 1 — Préparation des comptes (en cours)
- **Fait** : accès réseau de la session ouvert à 5 services (Anthropic, Supabase, Microsoft Graph, connexion Microsoft, Vercel).
- **Testé** : les 5 services répondent depuis la session (refus « sans clé » attendu pour Anthropic, Supabase et Vercel).
- **Reste** : les parties 1, 2, 3, 4 et 5 du guide par l'utilisatrice, puis vérification de chaque clé et de chaque compte.

### Construction anticipée (6 novembre 2026, sans attendre les comptes)
- **Fait** : application Next.js (connexion par lien magique, accueil protégé) ; schéma de base (17 tables, RLS partout, rôles, historique, journal) et référentiel de 97 compétences ; règles métier (téléphones, trigrammes, doublons) ; lecture du fichier Excel avec rapport ; module IA unique (`src/lib/ai`) ; calcul du score de matching explicable.
- **Testé** : 70 tests automatiques, dont les règles d'accès sur une base Postgres temporaire ; compilation et pages vérifiées dans un navigateur.
- **Ensuite** : écrans consultants et missions ; dès que les comptes sont prêts, mise en ligne, création de la base réelle, import Excel.

### Écrans (6 novembre 2026)
- **Fait** : tableau de bord ; consultants (recherche, fiche modifiable avec historique et journal, liens SharePoint, alerte disponibilité > 3 mois) ; missions (saisie du besoin, extraction IA, exigences ajustables, classement explicable, suivi des propositions, statut de mission).
- **Testé** : 72 tests (dont la sélection des candidats et la recherche sur base temporaire avec RLS) ; compilation et affichage des pages sans base. Test de bout en bout impossible avant la création de Supabase (pas de Docker dans la session).
- **Ensuite** : administration (utilisateurs, coûts, pondérations, export Excel) ; mise en ligne dès que les comptes sont prêts.

### Mise en place réelle (9 novembre 2026)
- **Fait** : base créée dans Supabase (17 tables, RLS partout, 97 compétences), inscription libre fermée, adresses de connexion réglées sur le site Vercel, compte administrateur créé ; code publié sur `main` ; corrections Vercel (type Next.js, dossier de sortie).
- **Testé** : contrôle des tables et de la RLS directement dans Supabase ; construction Vercel réussie (erreur de dossier de sortie corrigée).
- **Ensuite** : liaison Supabase ↔ Vercel par l'utilisatrice, puis premier test de connexion en ligne.

### Étape 5 — Connexion SharePoint (9 novembre 2026, en cours)
- **Fait** : module `src/lib/sharepoint` en lecture seule (jeton Microsoft, parcours des dossiers métier, delta, téléchargement en mémoire, empreinte SHA-256, extraction locale .docx avec mammoth et .pdf avec unpdf, deux bibliothèques gratuites) ; analyseur des noms de fichiers (provisoire) ; association Word ↔ PDF (trigramme, puis similarité de texte locale, puis fonction ; un PDF ne va jamais à deux Word).
- **Testé** : 24 nouveaux tests (99 au total, tous verts) avec des fichiers Word/PDF générés et un Microsoft Graph simulé.
- **Ajouté ensuite** : scripts `scripts/inventaire-sharepoint.ts` et `scripts/echantillon-association.ts` (prêts, pas encore lancés) ; migration `20261109000007_association_documents.sql` (méthode/similarité d'association, table `sharepoint_etat` pour le lien delta) — **déjà appliquée dans Supabase**.
- **Contrôle 17 h 45** : nouveau jeton toujours **sans aucun rôle** ; lecture du site refusée (Graph 401 « generalException »). Le consentement n'est pas encore effectif côté Microsoft.
- **Bloqué** : le jeton Microsoft ne contient aucune permission → `Sites.Selected` (type « Application ») doit recevoir le **consentement administrateur** dans Entra. Ensuite : inventaire réel, calibrage de l'analyseur sur les vrais noms, échantillon de 20, jalon A.

### Tableau de suivi et nouvelle présentation (9 novembre 2026, demande de l'utilisatrice)
- **Fait** : page « Tableau de suivi » = copie fidèle de l'Excel (tous les onglets, mêmes en-têtes, même ordre, prénom et nom séparés) ; filtres par colonne façon Excel, tri, recherche, modification d'une cellule (double-clic) ou d'une colonne sur plusieurs lignes, copie des emails/téléphones, export Excel (admins) ; les modifications de l'onglet principal mettent à jour la fiche consultant (historique + journal). Nouvelle présentation : menu à gauche, couleurs de marque, tableau de bord refait. Tables `tableau_onglets` / `tableau_lignes` créées dans Supabase (RLS).
- **Testé** : 83 tests (dont RLS des nouvelles tables, lecture multi-onglets, filtres, tri, mise à jour des fiches) ; compilation ; écrans vérifiés dans un navigateur.
- **Ensuite** : l'utilisatrice réimporte son fichier Excel (Paramètres → Import) pour charger tous les onglets ; couleurs exactes d'Unitech à fournir.

### Étape 5 — inventaire et association (9 novembre 2026)
- **Fait** : lecture SharePoint opérationnelle (1 920 fichiers, 80 dossiers métier). Convention réelle : « UNITECH SOLUTIONS - CV Prénom Nom - Métier.docx » (Word Unitech nominatif) et « UNITECH SOLUTIONS - CV TRI - Métier.pdf » (PDF anonymisé) ; 430 PDF hors convention = CV d'origine des consultants. 501 Word associés à leur PDF anonymisé (même dossier, même trigramme ; 91 avec plusieurs versions PDF, la plus récente en premier) ; 383 reliés à une fiche consultant par le nom.
- **Testé** : lecture seule, enregistrement en base contrôlé (501 Word, 511 PDF).
- **Reste** : 129 Word sans PDF trouvé, 118 Word sans fiche consultant, documents hors convention — à traiter plus tard (décision de l'utilisatrice).

## Réponses reçues (6 novembre 2026)
1. Boîte de candidatures : adresse existante **`recrutement@unitechsolutions.fr`** (type de boîte à relever en partie 3.1 du guide). L'utilisatrice **est l'administratrice Microsoft 365** → la partie 3 du guide est un pas-à-pas d'administration (plus de demande à un tiers).
2. CV SharePoint rangés **par métier** (un dossier par métier).
3. Connexion des équipes avec **leurs comptes Microsoft 365** : oui (coût supplémentaire : 0 €).

## Questions en attente (à toi)
Aucune pour l'instant. Prochaine action : suivre `GUIDE_PREPARATION.md` (parties 1 à 5) puis écrire « Guide suivi ».

## Décisions à confirmer (appliquées par défaut, non bloquantes)
| # | Décision recommandée | Pourquoi |
|---|---|---|
| D20 | **Un seul onglet à terme** : le tableau de suivi (copie de l'Excel) devient la vue principale ; un clic sur une ligne ouvre la fiche complète (compétences, documents, propositions, historique). L'onglet Consultants disparaît. **À faire après le test des CV SharePoint** (décision de l'utilisatrice du 9/11/2026). | Supprimer le doublon entre les deux vues. |
| D1 | **Tâches planifiées** : Vercel Cron (inclus dans Vercel Pro) pour la relève des emails (toutes les 15 min) et la synchronisation de nuit ; GitHub Actions déclenché à la main pour l'import initial. | Aucun coût en plus ; Vercel Pro limite une exécution à quelques minutes, suffisant pour des lots incrémentaux ; l'import initial (long) tourne jusqu'à 6 h dans GitHub Actions, gratuit pour ce volume. |
| D2 | **Import « de test » de l'étape 4** dans une base Postgres temporaire de la session, puis dans un schéma séparé du projet Supabase, plutôt qu'un 2e projet Supabase. | Un 2e projet Supabase Pro coûte environ 10 $/mois de plus. |
| D3 | **Réponse automatique** de la boîte de candidatures faite par Exchange (réponses automatiques de la boîte partagée), pas par l'application. | Évite de donner à l'application le droit d'envoyer des emails (`Mail.Send`) ; plus simple et plus sûr. |
| D4 | **Vecteurs sémantiques** : modèle multilingue gratuit (ex. `multilingual-e5-small`) plutôt que `gte-small` (surtout anglais) si le test montre un écart ; poids sémantique modeste dans le score. | Les CV sont en français. À trancher sur l'échantillon, sans coût. |
| D5 | **Pas de rôle « lecture seule »** en V1. | Ajout facile plus tard si besoin. |
| D6 | **Trigramme** : prendre le trigramme déjà présent dans l'Excel quand il existe ; pour les nouveaux, règle proposée : accents retirés, tirets/apostrophes/espaces supprimés ; particules « de, du, des, d' » ignorées si un autre mot suit ; « Le / La » conservés (partie du nom). Exemples : Le Goff → **LE** (JLE), De La Tour → **LA** (xLA), Jean-Marc Dupont → **JDU**, Éloïse Gérard → **EGE**, D'Artagnan → **AR**. | À valider sur les trigrammes réels de l'Excel à l'étape 4 (je mesurerai le % de concordance). |
| D7 | **Accès Microsoft à la boîte** : `Mail.Read` seul (lecture), via le contrôle d'accès Exchange « RBAC for Applications » limité à la boîte. | Moindre privilège ; l'état « traité » est gardé dans la base. |
| D9 | **Dépôt des CV reçus par email** : dans le dossier métier correspondant au poste détecté, sinon dans un dossier `À classer`. | Respecte le rangement actuel par métier ; l'outil suit le fichier s'il est déplacé ensuite. |
| D10 | **Connexion réservée au groupe « ATS – Utilisateurs »** dans Entra ID ; si l'option groupe n'est pas incluse dans l'abonnement, affectation personne par personne (pas d'option payante). | Retrait d'accès en un clic côté Microsoft, sans surcoût. |
| D11 | **Historique de `recrutement@`** : seuls les emails reçus après la mise en service de la phase 2 sont traités ; l'historique pourra l'être ensuite, après estimation. | Évite un traitement de masse non estimé ; les anciens CV sont déjà dans SharePoint. |
| D12 | **Connexion par lien magique** au démarrage (inscription libre désactivée : seuls les invités reçoivent le lien) ; pas de filtre sur le nom de domaine pour l'instant (décision de l'utilisatrice). Connexion Microsoft ajoutable plus tard. | Démarrer sans les réglages Entra 3.1 et 3.4. |
| D13 | **Supabase reste à Londres** (`eu-west-2`) au lieu de Paris : la région ne peut pas être changée sans recréer le projet ; le Royaume-Uni bénéficie d'une décision d'adéquation RGPD. À mentionner dans le registre des traitements. | Décidé par l'utilisatrice le 9/11/2026. |
| D14 | **Garde-fou association** : même avec un seul PDF au bon trigramme, si les deux textes n'ont presque rien en commun (similarité < 0,3), l'association passe en « douteux » au lieu d'être automatique. Seuils (0,5 minimum, écart 0,15) à calibrer sur l'échantillon. | Évite d'associer le CV d'un homonyme de trigramme. |
| D17 | **Import de fichier = ajout** (décision de l'utilisatrice du 15/11/2026) : un fichier importé s'ajoute à la base, colonnes rattachées par titre ; consultant existant (email, sinon téléphone) = cases vides seulement ; colonnes absentes ignorées sauf si l'admin les coche (ajoutées en fin de tableau et dans l'Excel). Le fichier de suivi reste relu chaque nuit. | Confirmé. |
| D18 | **Couleurs** : bleu provisoire, modifiable en un seul endroit (`src/app/globals.css`, famille « marque »). | En attente des codes couleur / logo d'Unitech. |
| D19 | **Traitements en masse** : modifier une colonne, copier emails/téléphones, exporter la sélection (export réservé aux admins, règle du brief). | Autres traitements à préciser par l'utilisatrice. |
| D8 | **Haiku et Sonnet 5.5** : thinking désactivé ou `effort: low` pour les extractions. | La réflexion est facturée comme sortie ; inutile pour de l'extraction. |

## Coûts IA réels
| 10/11/2026 | Analyse de 323 CV (lot Haiku 5.5) | 0,17 $ |
| Date | Traitement | Coût réel |
|---|---|---|
| — | — | 0 $ |

### 10/11/2026 — Corrections (mission, recherche, CV Unitech, lien Email)
- Fait : statut de mission enregistré automatiquement (« Enregistré ✓ ») ; recherche : badge « mot dans le CV » + case pour l'exclure ; CV Unitech générés conservés (table `cv_unitech_generes`) et listés sur la fiche et la carte mission ; lien « Email » remplacé par « CV reçu » (fichier copié dans SharePoint, `Candidatures reçues/<mois>`).
- Testé : 153 tests, règles RLS (21), build.
- Suite : 522 CV de l'historique du groupe sans fichier (accès groupe retiré) — récupérables si Group.Read.All est remis temporairement (à décider).

### 10/11/2026 — Correction des statuts
- Fait : « CDI / Freelance » dans l'Excel ne donne plus « consultant » ; 259 fiches remises en « candidat » (historique `correction_statut`, liste d'origine sauvegardée). « En mission » = déjà en mission, pas disponible.
- Testé : test du statut lu dans l'Excel ; contrôle en base (4 259 candidats, 72 en mission, 2 inactifs).
- Suite : rien.

### 10/11/2026 (soir) — Tests et corrections
- Fait : liens CV Word inutilisables (Outlook) remplacés dans les missions ; 13 CV SharePoint restés au modèle Unitech vierge signalés avec ce motif ; coût des seconds essais (Sonnet) compté au bon tarif.
- Testé : 156 tests, matching sur les 3 missions, tableau, accès sans connexion refusés.
- À surveiller : aucune exécution planifiée GitHub depuis la création du workflow (seulement les lancements manuels) ; vérifier après 2 h.

### 11/11/2026 (2 h 50) — Contrôle des tâches de nuit
- Constat : une seule exécution planifiée GitHub depuis la création (emails, 21 h 50 UTC au lieu de 21 h 17) ; rien depuis : ni emails horaires, ni Excel (01 h 00 UTC), ni CV (01 h 30 UTC).
- Cause : planificateur GitHub non fiable (retards, exécutions sautées), le code et le secret fonctionnent (lancements manuels et exécution de 21 h 50 réussis).
- Proposition (à valider) : planification de secours par Supabase (pg_cron) appelant les mêmes adresses, clé stockée dans le coffre Supabase par l'utilisatrice.

### Liste du 11/11/2026 (go donné) — FAIT, sauf actions de l'utilisatrice
1. Bilan quotidien pour les administrateurs : ce qui a réussi ou échoué dans les tâches de la nuit (Excel, CV, emails, sauvegarde).
2. Rappel avant expiration de chaque secret (Microsoft, Vercel, GitHub, Supabase, IA…) : date saisie par un admin, rappel 30 jours et 7 jours avant.
3. Relevé de la consommation IA (jour et semaine) avec le plafond du mois.
4. Planificateur de secours Supabase (pg_cron), en attente du go.
5. Recherche : pour un résultat trouvé dans le CV, afficher l'extrait contenant le mot et préciser quel CV (SharePoint ou reçu par email). Option (a) validée, capture à montrer avant mise en ligne.
6. Recherche en conversation (onglet Consultants) : phrase libre → critères (IA, ~0,1 centime/question) → matching sans IA sur toute la base ; affinage dans la conversation. Critère disponibilité ignoré pour l'instant.
7. Nouveau champ « Mobilité » sur la fiche, saisi à la main (Paris, Île-de-France, France, Monde entier…), utilisé dans les filtres et la recherche.
8. Nouvelle page Consultants (modèle fourni le 11/11) : filtres à gauche, résultats en cartes à droite mis à jour en temps réel ; capture à montrer avant mise en ligne.

### 11/11/2026 — Liste réalisée
- Fait : mobilité (champ fiche) ; extraits de CV dans la recherche ; bilan du jour administrateurs (tâches, échéances des secrets, consommation IA) ; section Recherche (conversation, filtres, cartes) ; planificateur de secours Supabase (pg_cron, 5 min après GitHub) + protection contre les doubles passages.
- Testé : 166 tests, moteur de recherche sur données réelles (DevOps, Orange, banque), aperçu écran ordinateur et téléphone, planificateur inactif sans clé.
- Suite (utilisatrice) : clé `cron_secret` dans Supabase Vault ; dates des secrets ; puis la liste A_FAIRE_14H.md.

### 12/11/2026 (nuit) — Matching contextuel, récupération des CV, écrans
- Fait : statuts (tous candidats, filtre retiré des Emails et de la Recherche, 72 « en mission » corrigées) ; référentiel de compétences regroupé (5 601 → 5 117, familles .NET, versions ignorées) ; matching contextuel (compétence trouvée dans le CV ou la ligne Excel = 60 % des points, technologie de l'intitulé, 4 obligatoires au plus) ; 1 408 fichiers SharePoint lus, 219 CV reliés, 161 fiches créées, 189 PDF anonymisés rattachés ; analyse IA de 241 CV lancée (≈ 0,17 $) ; écrans Missions, Exigences, Recherche, Emails (modèles), Cas à vérifier refaits.
- Testé : 180 tests (dont 24 règles d'accès), classements .NET (24 → 44 profils ≥ 50), Full Stack (11 → 39), recherche « Développeur .NET », captures des écrans.
- Suite : point du matin ; actions de l'utilisatrice (clé du planificateur de secours, dates des secrets, A_FAIRE_14H.md).

### 12/11/2026 (nuit, suite) — Mobile
- Fait : barre d'onglets en bas, menu plein écran, encoche et barre système respectées, installation sur l'écran d'accueil (manifeste, icônes), écrans adaptés (consultants en fiches avec appel, mission avec score visible et compétences repliées, recherche avec filtres repliés), iPhone sans zoom à la saisie ; exigences « Obligatoires / Souhaitées » expliquées ; matching contextuel mémorisé (≈ 2 s par mission).
- Testé : 29 écrans sur 6 appareils (iPhone SE, 15, 15 Pro Max, Pixel 7, Galaxy S8, iPad Mini), plus aucun débordement ; 180 tests.
- À décider : LinkedIn (lien sur la fiche + import du PDF exporté depuis LinkedIn, ≈ 0,005 $ par profil).

### 12/11/2026 (nuit, fin) — WhatsApp, besoin en bref, avis IA, sécurité
- Fait : bouton WhatsApp partout où l'on peut appeler (wa.me, message pré-rempli, aucune connexion) ; « Le besoin en bref » (indispensables + environnement technique) à la création et sur la mission ; « ✨ Avis IA » sur demande par consultant (Haiku, ≈ 0,1 centime, gardé en base) ; revue de sécurité (28 tables sous RLS, droits des fonctions resserrés, uuid corrigé : 0 faille connue) ; route d'essai CV Unitech supprimée ; LinkedIn abandonné (RGPD, conditions de LinkedIn).
- Testé : 182 tests (dont 26 règles d'accès), export Excel, captures ordinateur et téléphone.
- Suite : uniquement les actions de l'utilisatrice (A_FAIRE_14H.md), puis invitation des collaborateurs.
- 12/11 3 h 15 : résultats de l'analyse IA des 241 CV récupérés ; 1 075 fiches ont désormais des compétences analysées (contre 914) ; index des textes rafraîchi.

### 13/11/2026 — Passe UX/UI et écran des recruteurs
- **Fait** : les « Traitements des dernières 24 heures » sont retirés du tableau de bord (le résumé technique reste dans le bilan des administrateurs). Les recruteurs ne voient plus aucune alerte technique : rapprochement Word ↔ PDF masqué, lignes Excel masquées. Nouvelle charte : cartes blanches nettes, boutons bleu Unitech, titres de blocs lisibles. Cartes de profils (mission) refaites : score bien visible, actions alignées, « Pourquoi ce score » sans détail technique. Statut « En mission » retiré de la fiche.
- **Testé** : typage, 185 tests, captures ordinateur (recruteur et admin), contrôle mobile iPhone SE / Pixel 7 sans débordement.
- **Suite** : actions de l'utilisatrice (A_FAIRE_14H.md) ce week-end.

### 13/11/2026 (après-midi) — Fiche consultant, vitesse, reprise de la boîte personnelle
- **Fait** : fiche consultant avec aperçu du CV, missions ouvertes pour ce profil (pastilles), évaluation pour la mission d'origine ; score en jauge et « Pourquoi ce score » en clair ; nombre de profils pertinents sur la liste des missions ; classement des missions gardé en mémoire côté serveur (recalcul à la modification ou toutes les 15 min). Téléphones étrangers reconnus (133 corrigés, 8 à reprendre à la main). Consultants : vues « Toute la base / Reçus par email aujourd'hui / Ajoutés depuis SharePoint aujourd'hui ». Reprise unique du dossier Outlook « Consultant » de l'administratrice (accès Exchange temporaire, retiré) : 577 emails, 469 CV, 142 fiches créées, 195 complétées, 0,99 $, CV non déposés dans SharePoint (décision : rangement au moment du Word Unitech).
- **Testé** : 184 tests, build de production, captures, contrôle des droits Exchange (InScope False après retrait).
- **Suite** : jalon C (4 missions passées à créer + personnes retenues), jalon D (infos RGPD), envoi test, 12 doublons et 5 CV illisibles à trancher.

### 15/11/2026 — Import de fichiers annexes (ajout, sans écrasement)
- Fait : Paramètres → Import d'un fichier Excel ajoute le contenu à la base (plus de remplacement du tableau). Colonnes rattachées par titre ou par sens (« Tél » → « Téléphone »). Personne déjà en base : seules les cases vides sont remplies. Colonnes absentes : cochables pour les ajouter. Nouveaux consultants (origine `import_annexe`, migration 33) ajoutés au fichier Excel de suivi la nuit ; cases remplies sur des personnes déjà dans l'Excel recopiées la nuit, uniquement dans des cases vides ; colonnes ajoutées créées en fin de 1re ligne de l'Excel.
- Testé : 186 tests (dont import annexe avec base simulée), rattachement vérifié sur les 18 colonnes réelles, lint, build.
- Suite : mise en production après le go de l'utilisatrice, puis import de ses fichiers annexes.


### 15-16/11/2026 — Corrections et vitesse
- Fait : écran Consultants rechargé (envoi sans compression manuelle, relecture directe en secours) ; effacement d'une fiche sans page 404 (retour à la liste) ; croix du panneau réparée ; panneau de fiche ouvert instantanément (aperçu du tableau) ; fiche lue en parallèle de la vérification du compte, journal écrit après la réponse ; règles d'accès de la base évaluées une fois par requête (migration 34, appliquée) : 900 ms → 15 ms sur 30 000 lignes, recherche 106 → 4 ms.
- Testé : 186 tests dont 25 de règles d'accès, contrôle en base (82 règles réécrites, compte inconnu toujours sans accès), build.
- Suite : retour de l'utilisatrice sur la vitesse réelle ; 2 fiches vides issues de l'import à effacer par elle.

### 16/11/2026 — Connexion Trello (lecture seule)
- Fait : lecture du tableau Trello « new tab UTS 2027 » (migration 35 : champs trello_*, tjm, statuts « chez le client » et « en pause ») ; une carte = une mission (identifiant stable, jamais de doublon), statut et recruteur tirés de la colonne, client du titre, compétences de la description + pièce jointe (une lecture IA par texte, TJM retiré), missions existantes reliées par intitulé ; tâche horaire GitHub (`trello`, minute 47) + bouton « Actualiser depuis Trello » (admin) ; TJM interne affiché ; plus de création de mission dans l'outil ; Paramètres → Trello = aperçu en simulation (rien n'est écrit). Lecture réelle désactivée sur les versions d'aperçu (même base que la production).
- Testé : 204 tests (dont 17 règles Trello), build. Pas de test réel depuis la session (Trello bloqué ici, clé seulement dans Vercel).
- Suite : l'utilisatrice vérifie Paramètres → Trello sur la version d'aperçu, puis go pour la mise en ligne et la première lecture réelle.

### 16/11/2026 — Grille des missions, vitesse, revue de sécurité avant l'ouverture aux équipes
- Fait : missions en grille « décision » ; classements jamais calculés deux fois, 2 à la fois au plus, préparés après chaque lecture Trello/email ; recherche dans les textes compétence par compétence (fin des dépassements de délai), gardée 6 h (migration 36) ; titres Trello « Poste - Client - Contact ».
- Sécurité : visiteur non connecté = aucun accès (vérifié en appelant l'API publique sur 22 tables et 6 fonctions) ; droits « anon » retirés, fonctions de déclenchement non appelables, ancienne recherche par motifs réservée au serveur, search_path figé, index en double retiré (migration 37) ; écrans admin fermés aux recruteurs (vérifié) ; mot de passe provisoire : changé côté serveur (impossible de retirer la mention sans le changer) ; désinscription des relances : confirmation par clic (les antivirus de messagerie ouvrent les liens) ; aucun secret dans l'historique Git. Non disponible : protection contre les mots de passe divulgués (offre Supabase supérieure).
- Testé : 209 tests (26 de règles d'accès), 27 écrans ouverts sans erreur (admin), parcours recruteur, build.
- Suite : réponse de l'utilisatrice sur la modification / suppression des missions ; carte Trello « IMPORTANT | % Contribution » (à ignorer ?).

### 16/11/2026 (matin) — Consultants, activité de l'équipe, matching par métier
- Fait : écran Consultants réorganisé (actions à droite, un bouton « Filtres », pastilles des filtres actifs) ; Paramètres → Activité de l'équipe (recherches, fiches consultées/ajoutées, modifications, par personne et par jour, actualisée chaque minute ; migration 38) ; missions modifiables/supprimables ; cartes « IMPORTANT » ignorées ; plus d'ajout automatique sur mission sans compétence (380 ajouts erronés retirés) ; matching par famille de métier (classements recalculés, clé v2) ; Trello ajouté au planificateur de secours Supabase chaque heure (migration 39 : GitHub ne déclenche que quelques fois par jour).
- Testé : 241 tests ; mission « Testeur QA fonctionnel » : le top 15 ne contient plus que des profils de test.
- Suite : proximité de sens (embeddings gratuits) pour les 20 points « contexte », jamais calculés jusqu'ici.

### 16/11/2026 — Matching avec IA
- Fait : 2e temps du matching par l'IA (Haiku lit la mission entière et les 30 premiers profils, anonymes → pertinent / à étudier / hors sujet + raison, migration 40 `avis_matching`) ; ordre : pertinents, à étudier, non lus, hors sujet ; avis affiché sur chaque profil ; métier d'après les titres devenu un simple indice (−30 %) ; classements recalculés (clé v3).
- Testé : 242 tests (dont tri IA simulé : ordre, aucun nom ni coordonnée envoyés, avis réutilisés) ; appel réel de l'IA seulement en production (clé sur Vercel).
- Suite : vérifier le coût réel après la première préparation des classements ; proximité de sens (modèle gratuit).


### 16/11/2026 — Bilan cliquable + tâches de nuit bloquées
- Fait : alertes du bilan cliquables (tâche en retard → Synchronisations, secrets → Échéances, secours → Santé) ; recopie vers l'Excel limitée à 90 s (le reste la nuit suivante) ; étapes secondaires de la tâche CV reportées si le temps manque ; exécutions restées « en cours » > 15 min closes en échec.
- Testé : 242 tests, compilation OK.
- Suite : relancer Excel et CV depuis Synchronisations ; récupération des fichiers CV (bouton admin) ; décision sur la méthode de matching.

### 16/11/2026 — Remplacer le Word Unitech + reprise du groupe recrutement@
- Fait : bouton « Remplacer le Word Unitech » sur chaque CV généré (Word déposé à la place de l'ancien, même nom, PDF refait) ; récupération des fichiers du groupe en plusieurs passages (lecture des fils reprise là où elle s'est arrêtée, réglage `reprise_groupe_fils`, arrêt avant 5 min).
- Testé : 242 tests, compilation, capture du bouton.
- Suite : relancer la récupération du groupe puis de la boîte « Consultant » ; refermer les accès ensuite.

### 17/11/2026 — Phase 1 « vitesse » (recommandation du développeur senior)
- Fait : classements des missions rangés dans la base (table `classements_mission`), recalculés en arrière-plan (tâche `matching` toutes les 10 min, recalcul ciblé quand une mission change, bouton « Recalculer », date affichée, ancien classement gardé pendant le calcul) ; écran Consultants paginé côté serveur (projection `tableau_vue`, 50 lignes, recherche/filtres/tri dans Postgres, export par critères) ; préchargement des 3,9 Mo supprimé ; recherche dans les CV en deux temps (extraits seulement pour la page) ; page mission allégée.
- Mesures (serveur local, base de production, « froid » = sans mémoire) : accueil 9,9 s → 1,5 s ; liste des missions 16,9 s → 1,0 s ; écran Consultants : 3,9 Mo téléchargés → 50 lignes (≈ 60 Ko) ; recherche « java paris » ≈ 0,3-0,9 s ; filtre de colonne 0,2 s ; mission ≈ 0,8 s (1,2 Mo → 1,1 Mo).
- Testé : 244 tests (dont base : migrations 42-43), compilation, parcours navigateur (recherche, filtre, page suivante, mission, liste) sans erreur.
- Suite : mise en ligne après go ; mesurer en production ; phase 2 selon les chiffres (fiche consultant ≈ 1,5-2,5 s : aperçu du CV).

### 17/11/2026 — Nouvelle méthode de matching (go de l'utilisatrice, option A : Voyage AI)
- Fait : empreintes de sens Voyage AI (5 078 fiches calculées, gratuit) ; présélection sens + compétences fusionnée ; note /100 + raison de l'IA sur 60 profils ; apprentissage par les décisions de l'équipe ; liste de métiers abandonnée ; export mission aligné sur l'écran.
- Testé : 244 tests (dont nouveau test du matching : profil proche par le sens lu par l'IA, notes gardées, aucune donnée personnelle envoyée), compilation. Comparaison avec l'ancienne méthode sur 3 missions (Support RATP, Testeur QA, Développeur IA) faite en ligne (la clé IA n'est que sur le site) ; copie des anciens classements gardée.
- Suite : vérifier la comparaison ; retour à l'ancienne méthode si moins bon.

### Nuit du 16 au 17/11/2026 — Vitesse phase 2, matching validé, fiche complète, tests de bout en bout, sécurité
- **Matching** : comparaison sur 3 missions (Développeur IA, Testeur QA, Support RATP) → la nouvelle méthode (sens + compétences, note IA sur 60) classe mieux sur les trois ; gardée. Recherche par le sens accélérée (6-12 s → 0,1-0,4 s : halfvec + HNSW, délai serveur 60 s).
- **Vitesse phase 2** : mesure des temps réels des écrans (Paramètres → Santé) ; accueil 25 → 12 lectures ; bilan 8 → 1 ; page mission 1,1 Mo → 0,5 Mo (20 profils puis les suivants, comptage en base) ; frise de la fiche lue en parallèle ; Paramètres → CV en une lecture jointe.
- **Fiche consultant** : toutes les cases modifiables (dont profil, compétences, colonnes libres) ; répercutées sur le tableau, l'Excel d'origine (remplacement la nuit), les fichiers SharePoint et le CV Unitech, le matching. Les cellules modifiées dans le tableau partent aussi vers l'Excel.
- **CV SharePoint** : 40 Word sans fiche (et non 118) → 14 rattachés (nom, ou trigramme + poste confirmé), 24 rangés dans « Sauvegardes ATS / À supprimer », 2 modèles laissés en place.
- **Sécurité** : fonctions récentes retirées à public/anon ; protection des mots de passe divulgués (HIBP) non disponible sur l'offre actuelle ; accès Microsoft temporaires refermés.
- **Tests** : 245 tests ; bout en bout 42/42 (admin) et 39/39 (recruteur), fiche de test créée/modifiée/effacée.
- **Documentation** : dossier de spécification (fonctionnalités + user stories) à jour : https://claude.ai/artifact/USNTKdcE8NzuZpFCurgeC5
- **Reste** : jalon D et test de restauration (17/11 en journée) ; vitesse phase 3 selon les temps réels ; vider « À supprimer » (utilisatrice).

### 17/11/2026 matin — Activité, tâches de nuit
- Fait : Activité → nombre de fiches ajoutées cliquable (par personne ou équipe ; aujourd'hui / 7 / 30 jours) → liste des consultants ajoutés (saisies + imports). Tâche Excel coupée en deux (écriture 2 h 05, relecture 2 h 25) ; durées de chaque étape de la tâche CV notées au fil de l'eau.
- Constaté : nuit du 16 au 17, tâches Excel et CV coupées par la limite de 5 minutes (Excel : 28 cases recopiées, 18 restantes). Accès Microsoft « Group.Read.All » encore présent dans le jeton à 2 h 04 malgré la révocation annoncée.
- Suite : vérifier la nuit du 17 au 18 (Excel, relecture, CV) ; révocation de Group.Read.All à refaire (utilisatrice).

### 17/11/2026 matin (suite) — Tâches de nuit réparées, notes, Trello, Word
- Excel : écriture d'une ligne en une seule demande (9 s/fiche → quelques secondes pour toutes) ; relancé à la main → terminé, 0 case en attente, Excel relu (8 fiches mises à jour, 1 créée). Relecture seule ≈ 4 min 30 : à accélérer.
- CV : le lot d'analyse du 15/11 (196 CV) n'aboutissait jamais (tout-ou-rien > 5 min) → enregistrement par morceaux ; 4 relances → 193 enregistrés, 3 échecs (0,14 $). Nouveau lot de 199 CV envoyé (0,14 $ estimé), récupéré par morceaux la nuit.
- Fiche : « Notes de l'équipe » datées et signées (plus d'écrasement).
- Trello : nouvelles missions aussi par « Sourcing Anaelle » et « Sourcing Amadou » (pas M CISSE) ; import au prochain passage horaire.
- CV Unitech : Word sans cadres flottants (bandeau et rubriques en paragraphes sur fond coloré), facile à modifier.


## 17/11/2026 — Matching « pertinents seulement »
- Fait : cause trouvée sur la mission UX/UI SNCF Réseau : la compétence indispensable « Audit UX » écartait 741 profils sur 746 (mot exact absent) → l'IA n'en lisait que 5. Désormais : plus d'élimination sur une compétence, l'IA lit 100 profils (28 designers UX/UI pour cette mission), seuls les profils notés ≥ 60 s'affichent ; nouvelle fiche → comparée aux missions proches.
- Testé : 247 tests OK, build OK. Notes IA non vérifiables depuis la session (clé Anthropic seulement dans Vercel).
- Suite : mise en ligne après accord ; recalcul automatique de toutes les missions (≈ 0,02 $ par mission).

## 17/11/2026 — Lenteurs : allègement de la base
- Fait : cause = tâches de fond qui occupaient la base pendant la journée (copie de l'écran Consultants refaite en entier jusqu'à ~40 fois/heure avec des lectures répétées ; 22 classements refaits toutes les 10 min ; index plein texte des CV refaits toutes les heures). Désormais : lectures en un seul appel (`competences_consultants_json`, `tableau_vue_empreintes`), passage de sécurité horaire, classements refaits au plus toutes les 3 h pour des fiches modifiées (une fiche modifiée dans l'outil est comparée tout de suite à ses missions), index CV toutes les 3 h, 10 premiers profils rangés à part (`classements_mission.premiers`) : lecture de la liste des missions 200 ms → 0,1 ms dans la base. Boutons mesurés (`mesures_ecrans.type = 'action'`).
- Testé : 247 tests, build ; projection identique (4 999 lignes, 0 différence).
- Suite : mise en ligne après accord, puis comparaison des temps réels (Paramètres → Santé) sur une journée.

## 17/11/2026 (soir) — Vitesse phase 3 (carte blanche jusqu'au 18/11 10 h)
- Fait : boutons sans attente (CV lu par l'IA en arrière-plan à la création et à l'ajout, Word Unitech préparé en arrière-plan, recherche en phrase libre mémorisée, suivi d'un profil immédiat), serveur gardé éveillé, serveur déplacé à Londres à côté de la base (requête 50-110 ms → 22-39 ms), objectifs de vitesse + alerte (Santé), tableau Excel mis à jour en place, une seule synchronisation Excel à la fois, Trello relancé en cas de panne passagère, horaires réels des synchronisations, aperçu Trello sur demande.
- Testé : 248 tests ; bout en bout 42/42 (admin) et 39/39 (recruteur) sur la copie avec l'accès d'essai.
- Suite : comparer les temps réels (Santé) demain ; à partir du 18/11 10 h, accord avant chaque mise en ligne.

## 18/11/2026 — Matching v2 et corrections
- Fait : corrections (message clair au lieu d'une page d'erreur sur une fiche, avertissement de doublon à la création, journal sans doublons de consultation) ; emails relevés chaque heure par la tâche matching ; matching v2 (critères obligatoires, recherche stricte dans les CV complets, IA sur CV complet, note plafonnée si critère non prouvé, profils proches, critères corrigeables, mesure de qualité) d'abord calculé en aperçu puis activé ; tri du tableau mesuré.
- Testé : 250 tests ; bout en bout 42/42 ; aperçu sur 29 missions (18 avec profils pertinents ; 11 sans : compétences rares ou critères trop stricts à corriger). Coût : 0,39 $ pour trois calculs complets.
- Suite : corriger les critères trop stricts (IARDT corporate, assurance construction…) ; mesurer la qualité avec les décisions de l'équipe ; mesurer le tri du tableau.

## 19/11/2026 — Audit vitesse et recherche
- Fait : empreintes vérifiées seulement après un changement (5 s toutes les 10 min supprimées) + index de détection ; tri du tableau sur lignes étroites (résultat identique) ; « Enregistrer » répond avant la suite ; temps serveur du tableau mesuré ; mesures de la copie de test ignorées ; recherche dans les CV : fonctions en droits du propriétaire avec contrôle « utilisateur actif » (6,2 s → 0,02 s sous RLS, cause des coupures à 8 s) ; écran Consultants : recherche uniquement dans les colonnes (plus de CV).
- Testé : 250 tests ; résultats identiques avant/après (tri, recherche CV : 656 pour « java ») ; accès anonyme refusé.
- Suite : vérifier les temps réels demain (Santé) ; à partir du 19/11 10 h, accord avant chaque mise en ligne.

## 19/11/2026 — Retours d'une collaboratrice après une semaine
- Fait : dates et heures affichées à l'heure de Paris partout (le serveur à Londres décalait l'historique d'une heure) ; lecture des CV par l'IA : réponse jusqu'à 4 000 jetons (1 500 coupait les CV longs → « lecture impossible ») ; « la fiche existe déjà » : la fiche existante est nommée avec un lien, et un double envoi rouvre la fiche qui vient d'être créée ; message clair « CV bien enregistré ✓ » quand l'IA n'a pas pu le lire ; écran d'une mission jamais bloqué par un calcul (classement préparé en arrière-plan) et chargement en parallèle ; évaluation IA détaillée par profil (récapitulatif + analyse point par point), une seule note partout.
- Testé : 250 tests, construction ; tests de bout en bout à refaire hors des heures de travail.
- Suite : suivre les temps réels de l'écran d'une mission ; vérifier qu'aucune fiche créée avec CV ne reste sans document.

## 19/11/2026 — PowerPoint du comité et vue Kanban
- Fait : PowerPoint du comité (19 diapositives : vision et chiffres réels, points bloquants, 9 modules en couleur et leur détail, diagramme de séquence, backlog, roadmaps fonctionnelle et technique à 6 mois, vision ERP) ; vue Kanban des missions (/missions/kanban) : mêmes colonnes que Trello, dans le même ordre, avec pertinents et suivis par mission (Trello fait foi, lecture seule).
- Testé : 250 tests, construction, capture de la vue Kanban sur les vraies données.
- Suite : glisser-déposer des consultants dans un pipeline par mission (roadmap M+2) ; écriture dans Trello seulement si elle est autorisée.

## 20/11/2026 — PowerPoint technique et glisser-déposer Kanban → Trello
- Fait : PowerPoint du comité refait (66 diapositives : architecture d'ensemble, architecture par module, diagramme de séquence de chacune des 36 fonctionnalités avec durées mesurées, avant / après / ne fait pas) ; vue Kanban : glisser une carte vers une autre colonne la déplace aussi dans Trello (seule écriture Trello autorisée, décision du 20/11/2026), carte déplacée tout de suite à l'écran, remise en place si Trello refuse, bouton « Annuler » 10 s, trace dans le journal ; statut et recruteur de la mission suivent la colonne (mêmes règles que la lecture horaire).
- Testé : 254 tests (règles de déplacement, refus d'identifiants invalides), compilation ; glisser-déposer essayé sur une copie locale avec l'envoi vers Trello bloqué (carte déplacée puis remise en place avec le message).
- Suite : jeton « lecture et écriture » posé par l'utilisatrice dans Vercel ; mis en ligne le 21/11/2026 avec son accord ; premier essai réel à faire par l'équipe (glisser une carte, vérifier dans Trello, Annuler), contrôlé ensuite dans le journal.

## 23/11/2026 — Un seul CV par consultant dans SharePoint, fiches en double
- Fait : SharePoint ne reçoit plus que le CV de base (Word + premier PDF) ; les CV d'adéquation suivants (Word et PDF) restent dans l'outil (espace privé `cv-adequation`, conversion PDF par Microsoft via un fichier temporaire retiré aussitôt) ; synchronisation de nuit : CV produits par l'outil rattachés à leur fiche par identifiant (jamais retirés d'une fiche choisie par l'équipe), noms rapprochés souplement, une seule fiche pour des fichiers au même nom ; fusion des 5 fiches d'Amine AIT OUMAJOUD en une (sauvegarde avant fusion), ses 4 CV rattachés.
- Testé : 259 tests (dont rapprochement souple des noms), compilation, migration appliquée (colonnes + espace privé).
- Suite : mis en ligne le 23/11/2026 avec son accord ; Aissata / Aissatou DIALLO : ne pas fusionner (décision du 23/11) ; premier CV d'adéquation réel à vérifier ; décisions restantes : lignes 5369-5371 de l'Excel (créées automatiquement le 20/11, à supprimer par elle), 3 CV d'adéquation d'Amine encore dans SharePoint.

## 23/11/2026 — Demande de CV aux consultants sans CV (préparée, rien n'est envoyé)
- Fait : filtre « Seulement les consultants sans CV dans l'outil » dans Emails → Rédiger (case à cocher, étape 2) ; modèle « Demande de CV et disponibilité » ; envoi préparé en brouillon (Emails → Envois, statut « préparée ») pour 3 578 consultants (email présent, non désinscrits, non inactifs, aucun CV lisible) ; un CV reçu en réponse est rangé sur la fiche de la personne à qui on a écrit (jamais une nouvelle fiche), et la disponibilité de la réponse est lue automatiquement.
- Testé : 259 tests, compilation, eslint ; envoi préparé vérifié en base (3 578 envois « à envoyer », 0 email invalide, aucun doublon).
- Suite : mise en ligne à valider par l'utilisatrice ; envoi réel impossible tant que l'envoi n'est pas branché (droit d'envoi de la boîte ats-candidatures@ + EMAILS_ENVOI_ACTIF=1 dans Vercel) ; lancement prévu par elle (mercredi matin), ≈ 2 h 30 d'envoi à 25 emails par minute.

## 23/11/2026 (soir) — FinOps, découpage des CV, matching v3 mesuré
- Fait : relecture automatique des CV par l'IA coupée (1,63 $ dépensés le 23/11 avant coupure) — seule une mission nouvelle ou modifiée est lue une fois ; plafond IA par jour (1 $) en plus du mois, coût du jour dans Santé ; 1 499 CV découpés en expériences (métier réel, rôle, dates, technologies) en lot de nuit (0,86 $) avec empreintes ; moteur v3 (la base note tous les CV avec preuves) ; suivi vide par défaut (345 suivis « proposé » automatiques retirés, sauvegardés) ; boutons « Bon profil » / « Pas pour cette mission ».
- Testé : 270 tests ; vérification par un modèle de référence sur 15 missions (552 jugements, 2,26 $) : 10 premiers jugés bons = 25 % (v3 base seule) contre 19 % (matching actuel) ; lecture des parcours résumés par l'IA (0,05 $) : 77 % des bons profils accessibles retrouvés dans les 10 premiers, mais 51 % seulement des profils affichés sont bons (60 % au seuil 70). Objectif 8/10 non atteint : v3 NON activé (`matching_v3` = false), matching actuel conservé.
- Suite : décision de l'utilisatrice sur la suite du matching ; les clics « Bon profil / Pas pour cette mission » de l'équipe deviennent la vraie mesure (la référence n'est qu'une autre IA).

## 23/11/2026 (nuit) — Matching v3 avec l'IA activé
- Fait : candidats du bon métier (calcul de la base sur les CV découpés) → l'IA note les parcours résumés → relit en entier les 20 mieux notés → affiche ceux notés ≥ 75 ; notes gardées (`notes_v3`), jamais repayées ; activé (`matching_v3`), missions recalculées en arrière-plan.
- Testé : sur 15 missions et 552 jugements de référence (CV existants) : 79 % des profils affichés jugés bons (22/28), 13 missions sur 15 avec des profils ; tests 270. Coût du test 0,10 $ environ.
- Suite : retours 👍 / 👎 de l'équipe pour ajuster le seuil ; plafond IA du jour à 2 $ pour le premier calcul des ~30 missions, à remettre à 1 $ ensuite.

## 24/11/2026 (nuit) — Audit appliqué, import Collective, matching v3 activé
- Fait : point 1 texte des consultants tenu à jour fiche par fiche (fin du recalcul global toutes les 3 h) ; point 2 contrôle complet de la liste des consultants une fois par nuit ; point 3 recalcul v3 seulement si des CV sont découpés ; point 4 découpage vérifié seulement si un document change ; point 5 un seul planificateur (Supabase) ; point 6 réveil du serveur en semaine 8 h-19 h ; point 10 empreintes gratuites comptées 0 $ ; point 11 règle « test > 0,50 $ = accord » ; points 7 et 13 matching v3 avec l'IA activé sans plafond (≈ 124 profils lus en résumé par mission, relecture complète de tous ceux ≥ 60, affichage ≥ 75) ; import Collective des 20 offres les plus récentes : 98 candidatures, 52 nouvelles fiches (source « api »), 46 rattachées à des fiches existantes, sans doublon.
- Non fait cette nuit (risque pour l'usage du matin) : point 9 (CV reçus par email lus en lot de nuit) et point 16 (alerte « CV à rattacher » au lieu de créer une fiche) ; points 14 et 15 avec l'utilisatrice.
- Suite : plafond IA du jour remis à 1 $ après le premier calcul des missions ; comparaison IA Collective / outil présentée le matin.
- Bilan de fin de nuit (05 h 40, heure de Paris) : 36 missions sur 42 recalculées en v3 (1,66 $ dépensés sur la nuit, plafond du jour remis à 1 $). Les 6 autres (Team Lead IAM Data, AMOA/PO SNCF, Full Stack Java RATP, Pilotage opérationnel Microsoft, PO/Pilote opérationnel EDF, GED AMOE/MOE) gardent leur ancien classement : depuis 03 h 22 (heure de Paris), aucun appel à l'IA n'aboutit, alors que nos plafonds ne sont pas atteints (14,84 $ sur 25 $ ce mois-ci). Cause probable : crédit Anthropic épuisé, à vérifier par l'utilisatrice (console Anthropic → Billing). Les essais toutes les 10 minutes ne coûtent rien.
- Comparaison Collective / outil (82 candidats de 11 offres, aucune modification faite) : corrélation des classements faible (0,24). Sur les 18 candidats notés ≥ 70 par Collective, 1 seul est affiché par l'outil et 6 sont écartés pour « autre métier ». Causes : seuil de métier trop serré (3e meilleur − 0,10), parcours résumés trop maigres (le CV complet n'est relu qu'à partir de 60) et note globale au lieu d'une note critère par critère. Recommandations soumises à l'utilisatrice, aucune n'est appliquée.

## 24/11/2026 (matin) — Décisions de l'utilisatrice sur le matching (EN ATTENTE de son go, rien n'est lancé)
- Validé : plus d'étape « résumé » : chaque CV retenu est comparé EN ENTIER à la fiche de poste par l'IA (note /100) ; CV comparés = option B (même métier ou voisin + tous ceux qui contiennent les compétences obligatoires de la mission) ; note critère par critère « atteint / partiel / non » avec preuve tirée du CV (option b) ; affichés : tous les profils notés 31 ou plus, du plus haut au plus bas.
- Test : uniquement sur les missions de la colonne Trello « Missions en cours ».
- Statut : en attente (stand-by) jusqu'à son go. Restent à trancher par elle : budget IA mensuel (≈ 20 $ avec l'option B, contre 15 $ prévus) ; recharge du crédit Anthropic (aucun appel IA n'aboutit depuis le 24/11, 3 h 22).
- En attente (demande du 24/11) : une mission n'est lue qu'une seule fois par l'IA ; jamais de recalcul de la même mission, même si elle est modifiée. Budget IA mensuel : 25 $ (confirmé). Crédit Anthropic rechargé.
- En attente (24/11) : 1A validé : un nouveau CV est comparé aux missions déjà lues (seul le nouveau CV, sans relire la mission). Calcul uniquement pour les missions de la colonne « Missions en cours » (6 aujourd'hui) ; une mission traitée garde ses profils quand elle passe chez un recruteur (Sourcing …), sans recalcul.
- Correction du diagnostic : les IA appelées ce matin (lecture des cartes Trello) répondent ; le matching est bloqué par le plafond du jour de l'outil (1 $, 1,67 $ dépensés depuis minuit), pas par le crédit Anthropic. Cause exacte du blocage entre 3 h 30 et minuit encore à expliquer.
- En attente (24/11) : import Collective de toutes les offres ouvertes (≈ 579, dont 20 déjà faites) : une fiche consultant par candidat avec CV et coordonnées ; aucune mission créée ; rien écrit dans Collective ; doublons par email puis téléphone (candidat déjà présent = rattaché à sa fiche) ; comptage gratuit d'abord, chiffre et coût soumis avant import ; échantillon de 10 à 20 puis le reste. Lire une candidature la marque « vue » chez Collective.
- En attente (24/11) : plafond IA du jour relevé à 3 $ (1B) ; recalcul automatique du matching mis en pause d'abord, jusqu'au go sur le nouveau matching (2B). Diagnostic du blocage de la nuit : crédit Anthropic épuisé de 3 h 22 jusqu'à sa recharge, puis plafond du jour à 1 $ (1,66 $ déjà dépensés).
- En attente (24/11, remplace le 1B) : au moment d'appliquer le nouveau matching (son go), le plafond IA du jour est supprimé ; seul le plafond du mois (25 $) reste. À rediscuter plus tard avec elle.
- En attente (24/11), erreurs non réglées : glisser-déposer Kanban → Trello en échec sur son test (attente du message d'erreur) ; lignes 5369-5371 de l'Excel créées par l'outil le 20/11 (à supprimer par elle) ; 3 CV d'adéquation d'Amine encore dans SharePoint (rangement à lui soumettre) ; points 9 (CV reçus par email lus en lot de nuit) et 16 (alerte « CV à rattacher ») promis pour la nuit, non faits ; vérifier que les 225 CV envoyés à l'IA par la synchro du 24/11 (≈ 0,16 $) étaient bien nouveaux (pas repayés).
- En attente (24/11) : onglet « Collective » dans l'écran Consultants : profils venus de Collective, du plus récent au plus ancien, avec l'offre à laquelle ils ont postulé, leur CV et leurs coordonnées.
- En attente (24/11) : lenteur de l'écran Consultants (mesures sur 24 h : première ouverture 1,3 s d'habitude, jusqu'à 6,4 s ; retours jusqu'à 14,7 s ; créer une fiche 2,1 s ; enregistrer 1,2 s) : rechercher la cause (≈ 30 min, sans rien modifier), puis lui proposer les corrections avec leur justification.
- Vitesse (vérifié le 24/11) : la cause trouvée le 23/11 (recalcul global des textes toutes les 3 h, classement_v3 à 43 s) est corrigée : retour sur Consultants 0,06 s (1 fois sur 10) contre 2,9 s hier ; tri/filtre 0,4 s contre 1,3 s. Restent lents : créer une fiche (≈ 3 s) et première ouverture d'une fiche (≈ 2,4 s), cause côté outil à rechercher (en attente). Supabase : machine « Micro » (1 Go, 2 processeurs partagés) incluse dans le Pro ; base 231 Mo, entièrement en mémoire.
- En attente (24/11) : lui présenter les options de machine Supabase (Micro actuelle, Small ≈ +5 $/mois, au-dessus) avec leurs prix exacts et leur effet ; rien n'est changé.
- Décisions du 24/11 (en attente de son go) : points 1 à 4 (erreur Kanban, lignes Excel, connexion Microsoft/SharePoint, droit d'envoi de la campagne) : rien à faire de mon côté. 5B : les 18 missions chez les recruteurs gardent leurs profils, affichés à partir de 31 avec les notes déjà calculées (mention « ancienne note »). 6B : les 3 CV d'adéquation d'Amine copiés dans l'outil ET laissés dans SharePoint. 7B : CV reçus par email lus immédiatement (pas de lot de nuit). 8A : CV non rattachable = alerte « CV à rattacher » dans Cas à vérifier, rattachement en un clic, plus de fiche créée.
- Go du 24/11 (11 h 15) pour développer et mettre en ligne toute la liste d'attente, sans rien décider : 1A (Collective : import sans arrêt si la lecture des CV coûte moins de 5 $, arrêt au-delà) ; 2A (nouveau matching mis en ligne directement, le calcul des 6 missions en cours sert de test, résultat envoyé ensuite) ; 3B (nouveau CV comparé à toutes les missions ouvertes déjà lues, s'il passe le filtre métier + compétences).
- En attente (24/11, 17 h) : candidats des 559 offres Collective expirées récupérés par sous-agents en petits lots (option D) : 3 lots de 20 offres par nuit, les plus récentes d'abord (≈ 10 nuits) ; chaque CV passe par le circuit normal (fichier rangé dans l'outil, parcours lu par l'IA), sans dépôt SharePoint. Export Collective impossible (dit par l'utilisatrice).
- Fait (24/11 après-midi) : nouveau matching en ligne (version 2026-11-24.1-cv-complet, réglage matching_v4) ; plafond IA du jour supprimé ; candidats Collective par le circuit normal (file imports_collective, tâche « collective », CV rangé dans l'outil, consultable depuis la fiche) : échantillon de 10 fait ; 144 fiches « texte seul » à compléter et 176 candidats à importer, après confirmation de l'utilisatrice. Lenteurs en journée (mises en ligne + passages du matching) : matching et tâche Collective en pause jusqu'à 19 h (relance programmée dans la base), plus aucune mise en ligne pendant les heures de travail.
- À décider : comparaison des nouveaux CV aux missions lues la nuit seulement (≈ 22 h) ou toutes les heures (aujourd'hui toutes les 10 min, choisi sans son accord).

## 24/11/2026 (soir) — Go de l'utilisatrice : livraison de la liste d'attente
- En ligne : nouveau matching sur 3 colonnes (13 missions), rythmes chantier/service normal, plafond 1 $/jour ; candidats Collective par le circuit normal (CV dans l'outil + SharePoint « Candidatures reçues », parcours en lot de nuit pour les offres actives) ; onglet Collective ; alerte « CV à rattacher » ; 3 CV d'Amine copiés dans l'outil (laissés dans SharePoint).
- Obstacle : Collective limite à 2 000 profils ouverts par jour ; atteinte à 18 h 20 (heure de Paris) par la récupération des offres expirées ; reprise après 1 h (heure de Paris), arrêt à 6 h.
- Collective (24/11, 23 h) : reprise de la récupération des offres expirées SUSPENDUE à la demande de l'utilisatrice (sa connexion au site Collective est bloquée) : rien n'est relancé sans son accord.
- Vitesse (nuit du 24 au 25/11, option B validée : changements invisibles + base) : après « Enregistrer » sur une fiche ou la lecture d'un CV joint, seule la ligne de cette fiche est recalculée dans l'écran Consultants (avant : toute la base relue à chaque enregistrement, 2,4 à 9 s de travail de la base ; après : ≈ 1,1 s pour une fiche ; résultat vérifié identique ligne à ligne) ; fonction de base `competences_consultants_json_ids` (migration 073) ; index (migration 072). Mesure après : Paramètres → Santé, demain en journée.
- Obstacles notés cette nuit (à lui soumettre, rien de contourné) : 25 CV Collective de plus de 4 Mo refusés par la règle normale d'ajout de CV (fiche créée, pas de CV) ; 4 liens de CV refusés par Collective (403).
- Panne de la base (25/11, 2 h 35 → 3 h 27, heure de Paris) : base hors service ≈ 50 min (probable manque de mémoire de la machine Micro pendant la synchro CV de 2 h 35 + matching + textes), revenue seule (redémarrage). Synchro CV de la nuit non faite. Depuis, les tâches planifiées (pg_cron) échouent au démarrage (« job startup timeout ») : options soumises à l'utilisatrice, rien de modifié.
- Matching (nuit du 25/11) : 14 missions des 3 colonnes lues ; correction : un CV sans texte lisible ne compte plus comme note manquante (4 missions relues inutilement à chaque passage). Dépense IA de la nuit : 0,68 $ (plafond 1 $).

## 25/11/2026 — Journée
- 225 CV relus chaque nuit : cause = liste des profils lue jusqu'à 1 000 seulement (1 760) ; corrigé + un seul Word de référence (option A). Reste 48 CV (profil tiré d'un CV ajouté à la main) : question posée (A garder / B remplacer).
- CV Collective : plus de limite de taille (1A, dépôt SharePoint en morceaux) ; 25 CV repris. CV ajoutés à la main : limite 4 Mo gardée, message clair avant envoi (en ligne le 25/11 à 19 h 06).
- Collective : 598 candidatures récupérées en douceur le matin, importées le soir (343 fiches créées, sans IA). Récupération du reste la nuit du 25 au 26 (arrêt à 1 800 profils).
- Matching par le sens (décision du 25/11) en ligne : test Apache Hop (0 → 316 profils, 2 min, 0,25 $) puis 17 missions ouvertes (sauf Sourcing M.CISSE) relues la nuit ; plafond IA du jour relevé à 5 $ pour cette nuit (demande écrite de l'utilisatrice).
- En attente de sa réponse : lecture du profil des ≈ 1 900 candidats Collective (≈ 1,30 $) ; 48 CV (A/B).
- Plafonds IA (25/11, 23 h 40, demande de l'utilisatrice, phase de test) : plafond du jour 8 $, plafond du mois 30 $ ; à remettre à des valeurs « run » quand l'outil sera en service courant. Collective : aucune action jusqu'au vendredi 27/11 18 h (point prévu le 27/11 à 16 h 30). Missions : pastille « Lu / Pas encore lu » par personne.
- 26/11 : base redémarrée à 9 h 26 (panne), matching mis en pause puis relancé allégé ; statuts de fiche (Unitech en mission, en mission ailleurs, ne pas contacter) et base plus légère en ligne à 12 h 50 ; le soir : migration 079 (texte_lisible : recherche par le sens de 9-42 s à quelques ms) et reconstruction unique de la liste (8 019 lignes, dont 1 577 fiches hors Excel au lieu de 1 000) ; 2e passage : 0 écriture, 5,5 s. Tâche Collective toujours en pause (point vendredi 16 h 30).
- 29/11 (dimanche) : outil propre en ligne (matching qui ne travaille que s'il y a du nouveau ; empreintes des seules fiches modifiées ; compétences 1 fois par nuit ; étapes des anciens matchings retirées). Synchro Excel corrigée : une seule copie par ligne Excel, fiche touchée seulement si la ligne change (avant : 7 017 fiches « modifiées » chaque nuit, jusqu'à 35 copies par fiche) ; 6 306 fiches nettoyées, sauvegarde dans `sauvegarde_donnees_excel`. Amine OUMAJOUD (3B) : le nom qui fait foi est « AIT OUMAJOUD », à corriger par l'utilisatrice dans l'Excel.
- 29/11 : règle « la dernière modification gagne » en ligne (alerte « Conflit avec l'Excel » si la case a changé des deux côtés). Amine : fiche passée à « AIT OUMAJOUD » (3B), recopiée dans l'Excel la nuit suivante.
- 29/11 (soir) : **refonte visuelle** sur la branche `refonte-visuelle` (aperçu Vercel, pas en production) : charte, menu, barre du haut, tableau de bord, Recherche, Consultants (prénom + nom réunis, filtres dispo 15/30 j et TJM < 650 €, chiffres du vivier), Missions, Statistiques, Emails, Paramètres, Aide. Migration 083 (filtres et chiffres, aucune donnée modifiée). Éléments « plus tard » listés dans `docs/plus-tard-refonte/README.md`. Défaut trouvé (pas corrigé, à valider) : boutons « Rattacher » et « Garder l'outil / l'Excel » de Cas à vérifier.
- 29/11 (soir) : **refonte visuelle mise en ligne** (accord de l'utilisatrice, d'un bloc) avec la correction des boutons de « Cas à vérifier » et la règle du TJM (fourchette = moyenne, « k » = salaire annuel). Build complet réussi, 288 tests.
- 29/11 (soir), noté sans action (décision de l'utilisatrice : pas la peine pour l'instant) : 136 fiches Collective sans email ni téléphone (ex. consultants proposés par une société : Collective donne les coordonnées de la société, non enregistrées) ; les CV Collective ne sont pas comparés au profil (un dossier anonymisé passe sans alerte).
- 29/11 (nuit) : base tombée à 21 h 45 (comparaison de 972 profils Collective à 26 missions), redémarrée ; interrupteur « ne plus comparer les nouveaux CV » en ligne ; points 4 et 8 en ligne ; 120 + 41 fiches supprimées (sauvegarde `sauvegarde_suppression_collective`, lignes Excel écartées) ; 753 profils Collective en lecture IA (lot de nuit) ; import du reste de Collective lancé (3 nuits) ; date limite des missions, type de contrat, dossiers complets et fiche unifiée prêts (pas encore en ligne).

## 01/12/2026
- Panne de l'outil de 3 h 10 à ~9 h : Vercel plan gratuit, temps de calcul (Fluid Active CPU) épuisé (4 h 16 / 4 h). L'utilisatrice est passée au plan Pro ; tâches de nuit reprises.
- En ligne (accord « mets en ligne ») : filtre « Type de contrat » dans Recherche (« Les deux » sort avec Freelance comme avec CDI ; fiches sans type écartées dès qu'un choix est coché) ; guide pas à pas de l'Aide (8 étapes, `aide/guide.tsx`).
- Données (accord) : email de Léane Tinedor corrigé (.comm → .com) ; règle « faux numéro +33600000000 écarté » validée ; 4 fiches supprimées avec sauvegarde (`sauvegarde_suppression_collective`) et ligne Excel écartée : ligne 5205 vide, Mélissa LEFEBVRE, Jomaa Marwa, Leclerc H. (CV refusés par Collective). Ahmed CHTOUROU (fiche Excel d'origine, sans CV) gardé en attente de sa décision.
- Collective : décision A (les candidatures jamais enregistrées des offres déjà importées ne sont plus ouvertes). Le 01/12, toute l'équipe ne peut plus se connecter à la page web de Collective (compte actif, accès du connecteur fonctionnel) : support Collective à contacter.
- BFF : étudié, rien à faire pour l'instant (décision de l'utilisatrice).

## 02/12/2026 (nuit) : chantier « outil propre », étape 1
- Matching : une seule version (v5). Supprimés du code : v2 (critères), hybride, v3 (découpage, notes de parcours), v4, et leurs fonctions IA. Effacé de la base, avec sauvegardes `sauvegarde_matching_ancien_*` (décision B) : 31 anciens classements (missions fermées), 3 693 anciennes notes, 4 359 avis, 29 aperçus, 551 jugements de référence. Missions « Sourcing M.CISSE » : plus de profils, relecture sur accord (≈ 0,25 $ par mission).
- Corrigé au passage : une mission modifiée depuis l'écran pouvait relancer l'ancien matching v4 (payant) ; ouvrir une mission jamais lue lançait une lecture IA pendant l'ouverture.
- Sens unique entre modules : Consultants n'appelle plus Matching ni Emails ; Tableau n'appelle plus Consultants ; contrôle automatique `tests/architecture.test.ts` (2 exceptions connues : analyse-cv → emails, tableau → sync, à corriger le 3/12 et le 7/12).
- Tests ajoutés : matching v5 (5), enregistrement d'une fiche (7), architecture (5). Mise en ligne bloquée si un test échoue.
- Import Collective du samedi : programmé (samedi 6 h), essai à blanc réussi (8 candidatures : 5 nouvelles fiches, 3 rattachées, rien écrit).
- 02/12, contrôle du matin : défaut trouvé et corrigé : l'heure de Paris était lue « 03 h » (français) au lieu de 3, donc le contrôle complet de 3 h de la liste des consultants ne s'est jamais lancé, et le traitement Collective de nuit ne prenait qu'un CV à la fois au lieu de 8. Fonction unique testée `lib/metier/heure.ts`.
- 02/12 (10 h 30) : règle « missions et IA » (accord de l'utilisatrice) : colonnes travaillées = Missions en cours, Sourcing Anaëlle, Sourcing Amadou (M. Cissé : 0 $) ; lecture immédiate et complète d'une mission à son arrivée (Trello → passage du matching, enchaîné jusqu'à la fin) ; nouveaux candidats comparés aux missions travaillées dès que leur CV est lu ; plafond IA du jour 4 $, alerte > 2 $. Passages 9 h-17 h gardés en filet de sécurité, à revoir avec elle.
- 02/12 (midi) : 200 CV lus par mission au lieu de 500 (décision de l'utilisatrice, ≈ 0,10 $ par mission) : prêt et testé sur la branche, mise en ligne en attente de son accord explicite.
- 02/12 (après-midi) : 200 CV par mission EN LIGNE. Chantier de nuit en pause ; les 5 modules enchaînés vendredi 4/12 dès 17 h (tâche programmée unique), puis mise en ligne. Mesure piste 1 (sens + mots exacts) : 576/941 très bons profils dans les 200 premiers contre 584 avec le sens seul : écartée. Piste 2 (re-classeur Voyage) : en attente (clé Voyage + accord coût). Question ouverte : import Collective du samedi (garder ou mettre en pause), toujours programmé.
- 06/12 : piste 2 (re-classeur Voyage) arrêtée par l'utilisatrice après 1 mission de test (≈ 2 M de jetons, ≤ 0,10 $) : pas de dépense sur des missions qui ne sont plus d'actualité ; seules comptent les missions des colonnes travaillées. Le tri reste le sens seul (200 CV lus). Coût réel affiché par Voyage : 0,10 $ (rerank-2.5 payant, empreintes gratuites).
- 06/12 : mesure option 3 (mission décrite par ses seules exigences pour le tri par le sens), 16 missions en cours lues sur 500 CV, 385 très bons profils : dans les 200 premiers, actuel 233 (61 %), exigences complètes 235, obligatoires seules 227. Aucun gain : écartée. Coût 0 $ (1 372 jetons gratuits). Décision : aucune dépense de plus.
- 07/12 : mesure gratuite de la logique « la base compare tous les CV par les compétences déjà lues » (101 599 compétences, rapprochement exact + sens, années, poids obligatoire/souhaité), mêmes 16 missions, 385 très bons profils. Trouvés dans les 30 / 50 / 100 / 200 premiers : sens seul (actuel) 70 / 101 / 157 / 233 ; compétences seules 42 / 57 / 100 / 155 ; sens + compétences à parts égales 62 / 87 / 147 / 231. La note par compétences ne fait pas mieux que le sens : logique non retenue en l'état. Coût 0 $ (≈ 65 000 jetons Voyage gratuits).
- 07/12 : option A choisie par l'utilisatrice et mise en ligne : lecture des 200 CV par mission en lot (Batch API, moitié prix), mêmes notes ; lot relevé chaque heure (Trello) ; secours après 24 h = appel normal. Tests ajoutés (paquets, rattachement des notes, délai 24 h).
- 07/12 : défaut découvert : chaque envoi de 5 CV au matching était coupé à 30 000 caractères (limite du brief prévue pour UN CV) ; mesuré sur 8 missions : 903 CV sur 1 600 coupés ou absents. Décision de l'utilisatrice : limite relevée pour le matching (option 1, ≈ 0,06 $ par mission en lot). Mis en ligne le 07/12 ; les 25 missions déjà lues ne sont PAS relues (décision de l'utilisatrice). En attente de sa décision : limite de 9 000 caractères par CV (fixée sans son accord) ; inventaire de toutes les limites proposé.
- 03/12 : retours de l'équipe sur un profil en 4 niveaux (Très bon, Partiel, Moyen, Pas pour cette mission) + motif en un clic (métier, junior, senior, compétence, localisation, disponibilité ; jamais le TJM), profils écartés en bas de liste, compteur de qualité des 10 premiers. Migration 088 (« bon » devenu « tres_bon »). Tests ajoutés.

## 04/12/2026 : chantier « outil propre », les 5 modules d'affilée
- Tableau Excel : fusion de lignes rangée avec la synchro Excel (`lib/sync/fusion-lignes.ts`) ; tests de cohérence fiche / tableau (mêmes règles, seule différence voulue : une case vidée dans le tableau efface).
- Tâches automatiques : règles de rythme testées (`lib/sync/rythme.ts` : contrôle de 3 h, lecture en une fois) ; code mort retiré (relève emails de secours, copie unique des CV d'Amine déjà faite).
- CV et candidatures : relecture des CV illisibles rangée avec les emails (`lib/emails/illisibles.ts`) ; plus aucune exception au sens unique entre modules.
- Missions et Recherche : règles testées (colonnes travaillées, M. Cissé sans IA, Kanban, urgence à 2 jours).
- Pilotage, comptes, IA : réglages et modèles des anciens matchings retirés de la configuration et de l'export.
- 04/12 (soir) : tâches automatiques : le serveur répond « tâche reçue » tout de suite et travaille juste après (plus de fausses erreurs « HTTP2 framing ») ; résultat rangé dans la base (journal des tâches, ou réglages matching_dernier_passage / collective_dernier_passage).

## 12/12/2026
- Import Collective du samedi : 15 offres de la semaine lues (9 avec candidats), 29 candidatures importées (17 fiches créées, 12 rattachées, 0 ignorée), 29 CV déposés dans SharePoint, 0 crédit Collective. Offres du 04/12 hors règle (7 derniers jours) : l'utilisatrice garde la règle.
- Fusion AMRAOUI (accord de l'utilisatrice, 1A copier la date, 2A lignes Excel laissées dans l'Excel) : fiche « Mohamed elamine » (sans CV ni coordonnées) sauvegardée (`sauvegarde_suppression_collective`), sa date de disponibilité du 07/12 copiée sur la fiche gardée « Mohamed El Amine », ses lignes Excel écartées (`lignes_excel_ecartees`), suppression tracée au journal. Aucune écriture SharePoint ni Excel.
- Matching : coupe de 9 000 caractères par CV retirée (décision « pas de limite »). Notes déjà payées gardées (empreinte = texte complet, inchangée). Coût estimé : +23 % de texte lu (≈ 0,06 $ par mission en lot). Pas encore en ligne : attend son accord.
- Registre des limites : `docs/limites.json` (200 limites du code : rôle, effet, statut « à valider ») + `docs/limites.md` ; test `tests/limites.test.ts` qui bloque la mise en ligne si une limite non inscrite apparaît. À faire : validation par l'utilisatrice ; limites écrites dans les fonctions SQL pas encore relevées.
- Protection des données payées : test `tests/donnees-payees.test.ts` qui bloque tout code (application, scripts, nouvelles migrations) effaçant les notes de matching, fiches lues, découpages, avis, dépenses IA. Exception : suppression d'une personne (cascade, avec sauvegarde).
- Passages du matching 9 h-17 h : gardés (décision de l'utilisatrice).
- CV multiples : aucune perte constatée dans la base (plusieurs CV générés coexistent par fiche). Points vus : la fiche n'affiche que les 10 derniers CV générés, le bloc mission n'affiche que le dernier CV de la mission ; deux fiches « Aissatou / Aissata DIALLO » portent le même CV généré. En attente : ce que l'utilisatrice voit « sauter ».

## 14/12/2026
- **Fait** : contrôle du matin (jeton Supabase expiré, renouvelé par l'utilisatrice) ; lot de parcours Collective du 12/12 relevé (29 parcours, 0,014 $) ; cause des lancements perdus trouvée (appel envoyé 75-115 s après le précédent = « HTTP2 framing », 5 cas sur 5, 0 hors de cette fenêtre) ; correction A (accord de l'utilisatrice) : migration `20261214000089`, table `lancements_taches`, relance unique chaque minute (`ats-relance-lancements`).
- **Testé** : appel perdu provoqué à 17 h 41 (Trello), relancé à 17 h 42, réponse 202.
- **Historique des tâches** : option A, 30 jours (décision de l'utilisatrice) : `ats-purge-historique` chaque nuit à 4 h 40 (heure de Paris), migration `20261214000090` ; 234 lignes effacées au premier passage.
- **Suite** : la relance Collective doit faire partie de l'import du samedi (étape 7).

## 15-16/12/2026 : CV Unitech repris en entier
- **Constat** (CV de F. KHOUCHAF) : 86 tâches dans le CV, 83 dans le Word, toutes réécrites par l'IA (consigne « réécris de façon valorisante ») ; l'alerte « 80 % » comptait aussi diplômes, compétences, langues (121) ; seuil de 80 % posé sans accord de l'utilisatrice ; texte coupé à 30 000 caractères (72 CV plus longs).
- **Fait** (demande « que le CV soit repris en entier, applique à tous ») : consigne `CONSIGNES_CV_UNITECH` réécrite (recopie mot pour mot), envoi sans coupe en flux, contrôle exact `controle.ts` (liste des tâches absentes), ancien comptage retiré.
- **Testé** : 297 tests ; repérage des tâches vérifié sur 4 vrais CV (86 tâches trouvées pour F. KHOUCHAF). Pas encore d'essai réel (aucune clé IA dans l'environnement de travail) : à faire après la mise en ligne.
- **À confirmer par l'utilisatrice** (questions restées sans réponse, appliqué selon sa phrase « on ne change rien ») : fautes recopiées telles quelles (1B) ; langue du CV gardée, plus de traduction (2B) ; tâche manquante = liste affichée, pas de nouvel essai automatique (3B).

## Point du 29/12/2026 — Suivi au quotidien (sans IA), branche `claude/gracious-allen-3o1fgv`, PAS en ligne
- **Fait** (liste validée par l'utilisatrice, carte blanche « développer sans mettre en ligne ») : rappels sur la fiche + « Ma journée » à l'accueil ; type de contact sur les notes (Appel, Email, Rendez-vous, Note) ; écran Suivi (rappels, disponibilités à relancer avec « Dispo confirmée », derniers contacts, envoyés au client sans réponse, missions sans envoi, dossiers incomplets, doublons de toute la base) ; jours passés à chaque étape sur la mission ; viviers (listes partagées). Modules `lib/rappels`, `lib/viviers` (étage 2), `lib/suivi` (étage 4) ; migration 091 (ajouts seulement). Aide et `docs/FONCTIONNEMENT.md` (§ 6 bis) à jour.
- **Testé** : 308 tests (11 nouveaux), construction complète, contrôle du code ; migration essayée sur la vraie base dans une transaction annulée (rien enregistré).
- **Migration 091 appliquée à la vraie base le 29/12** (option A choisie par l'utilisatrice pour tester l'aperçu ; ajouts seulement, accès vérifiés comme recruteur). **En attente** : son essai sur l'aperçu, puis accord de mise en ligne. Écarts à lui présenter : étiquettes fusionnées avec les viviers ; aucun seuil « X jours » (listes triées du plus ancien au plus récent à la place).
