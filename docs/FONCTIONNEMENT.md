# Comment fonctionne l'outil (état réel au 12/12/2026)

Cette page décrit ce que l'outil fait **vraiment**, vérifié ligne par ligne dans le code et dans la base le 12/12/2026.
Ce n'est pas ce qui était prévu : c'est ce qui tourne. Les points qui ne collent pas sont listés à la fin (partie 9),
pour décision. Une fois validée par l'utilisatrice, cette page devient la référence : le code s'y aligne et chaque règle
reçoit un test.

---

## 1. Où vit chaque chose

| Quoi | Où | Qui fait foi |
|---|---|---|
| Fiches consultants (coordonnées, disponibilité, TJM, statut) | Base de l'outil (Supabase) | L'outil, avec l'Excel de suivi (la dernière modification gagne) |
| Fichiers CV | SharePoint (un dossier par métier) ; CV Collective et CV Unitech d'adéquation : rangés dans l'outil | SharePoint |
| Missions | Trello (tableau « new tab UTS 2027 ») | Trello |
| Fichier Excel de suivi | SharePoint | Synchronisé chaque nuit avec l'outil |
| Candidatures par email | Boîte `ats-candidatures@` (copie du groupe recrutement) | — |
| Candidatures Collective | Collective, importées le samedi | — |

---

## 2. Le rythme (heure de Paris, hiver)

| Quand | Tâche |
|---|---|
| Chaque heure, à h 07 | Lecture de Trello |
| Chaque heure, à h 22 | Lecture des emails (25 emails au plus par passage) |
| 2 h 05 | Excel : fiches de l'outil ajoutées et cases modifiées recopiées dans l'Excel, puis relecture |
| 2 h 25 | Excel : relecture (si elle n'a pas eu le temps à 2 h 05) |
| 2 h 35 | CV SharePoint : résultats de la lecture IA de la veille, nouveaux fichiers, puis envoi de la lecture IA de la nuit (lot à moitié prix) |
| 3 h (lun-ven) | Matching + contrôle complet de la liste Consultants |
| 9 h, 11 h, 13 h, 15 h, 17 h (lun-ven) | Matching (filet de sécurité, gardé le 12/12) ; 5 min après : textes des consultants remis à jour |
| 19 h à 5 h, toutes les 5 min | Traitement des candidatures Collective importées |
| 9 h à 17 h (lun-ven), toutes les 5 min | Serveur gardé éveillé |
| Lundi 3 h 45 | Sauvegarde de l'Excel dans SharePoint |
| Samedi 6 h | Import des candidatures Collective de la semaine |
| 5 h 50 (jours ouvrés) | Contrôle du matin |

En dehors des heures prévues, un passage du matching est aussi lancé dès qu'une mission arrive de Trello ou qu'une
candidature arrive par email (y compris le week-end).

---

## 3. Le chemin d'un CV

Un CV peut entrer par **quatre portes**. Toutes mènent au même résultat : une fiche, un texte, une « fiche IA » et une
empreinte de sens.

### 3.1 CV déposé dans SharePoint (chaque nuit, 2 h 35)
1. L'outil repère les fichiers nouveaux, modifiés ou supprimés.
2. Le Word est rattaché à une fiche **par le nom** (exact, puis écrit un peu autrement si une seule fiche convient).
   Sinon : aucune fiche créée, alerte « CV à rattacher » dans « Cas à vérifier ».
3. Le PDF anonymisé est associé au Word par le trigramme et le dossier métier (le plus récent).
4. L'IA lit le Word **le plus récent** de chaque consultant, en lot de nuit (moitié prix), sauf :
   fiche « Ne pas contacter » ; fiche dont la fiche IA vient déjà d'un CV reçu par email ou Collective ;
   CV déjà lu avec les consignes actuelles ; CV en échec deux fois (Haiku puis Sonnet) → « Cas à vérifier ».
5. Le lendemain à 2 h 35, la fiche IA est enregistrée : poste, résumé, années, compétences.

### 3.2 CV reçu par email (chaque heure)
1. Email interne ou sans pièce jointe : rien (aucune IA).
2. Même fichier déjà reçu : rattaché à sa fiche, sans IA.
3. CV scanné : l'IA en recopie le texte.
4. L'IA lit le CV **tout de suite** (prix normal).
5. Fiche retrouvée par l'email (du CV, sinon de l'expéditeur), puis par le téléphone ; sinon **fiche créée**
   (+ alerte « doublon possible » si une fiche porte le même nom).
6. Le CV est déposé dans SharePoint ; **la fiche IA de la personne est remplacée** par celle de ce CV.
7. Un passage du matching est demandé.

### 3.3 Candidature Collective (samedi 6 h, puis la nuit)
1. Samedi : candidatures des offres créées dans les 7 derniers jours ; personne connue (email, puis téléphone) =
   rattachée, sinon fiche créée ; jamais de fiche sans CV ni coordonnées.
2. La nuit : CV téléchargé, rangé dans l'outil et dans SharePoint (« Candidatures reçues »), **sans IA**.
3. Fiche IA lue en lot de nuit, seulement pour les offres actives, dans la limite du budget du jour.

### 3.4 CV ajouté à la main sur une fiche
L'IA le lit juste après l'ouverture de la fiche (en arrière-plan).

### 3.5 Ce que l'outil garde pour chaque consultant
- **Le texte complet** : tous ses documents (Word, PDF anonymisé, emails, Collective) + sa ligne Excel + poste + notes,
  remis à jour 5 min après chaque passage de jour.
- **L'empreinte de sens** (Voyage, gratuite) : poste + résumé IA + années + compétences + début du texte complet,
  **coupé à 8 000 caractères** ; recalculée quand ce texte change.
- **La fiche IA** : une seule par consultant, celle du dernier CV lu.

---

## 4. Le chemin d'une mission (Trello, chaque heure)

1. Toutes les cartes sont lues et visibles dans l'outil, avec leur colonne (statut : ouverte, chez le client, pourvue,
   en pause, fermée).
2. **Seules 3 colonnes sont travaillées par l'IA** : « Missions en cours », « Sourcing Anaëlle », « Sourcing Amadou ».
   Toutes les autres : 0 $.
3. Une carte d'une colonne travaillée, **nouvelle ou modifiée** (titre, description ou pièce jointe), est lue par l'IA :
   description + pièce jointe la plus récente (PDF ou Word de 4 Mo au plus), sans les lignes de TJM, coupée à 30 000
   caractères → poste, client, lieu, compétences obligatoires et souhaitées. 25 cartes au plus par passage.
4. Un passage du matching est demandé tout de suite.
5. Une seule écriture dans Trello : glisser une carte dans la vue Kanban la déplace de colonne.

---

## 5. Le matching

À chaque passage :
1. Empreintes des consultants dont le texte a changé (gratuit).
2. **Missions à lire** : ouvertes, dans une colonne travaillée, jamais lues (ou lecture pas terminée, ou carte modifiée).
   - La mission est comparée par le sens à **tous** les consultants qui ont un CV lisible ;
   - les **200 plus proches** sont lus par l'IA (Haiku), 5 CV par envoi, **en lot à moitié prix** (réponse en général dans
     l'heure, relevée au passage horaire de Trello ; sans réponse après 24 h : appel normal) ;
   - l'IA reçoit la fiche de poste (**coupée à 6 000 caractères**, sans TJM), la liste des critères, et chaque CV en
     entier (le Word le plus récent, nom, email et téléphone masqués) ; elle note chaque critère (atteint, partiel, non)
     et donne une note sur 100 ;
   - fiches « Ne pas contacter » jamais envoyées ;
   - une note est gardée tant que la mission et le CV ne changent pas : jamais repayée.
3. **Nouveaux CV** (empreinte changée depuis la dernière vérification) : comparés aux missions travaillées déjà lues ;
   lus par l'IA s'ils sont au moins aussi proches que le 200e de la mission.
4. **Affichés** : profils notés **31 ou plus**, du meilleur au moins bon. La note est une aide, jamais un refus.

Coût : environ 0,05 $ par mission (lot à moitié prix).

---

## 6. L'Excel de suivi (chaque nuit)

- **La dernière modification gagne** : chaque case est comparée à la copie de la veille. Changée seulement dans l'outil →
  écrite dans l'Excel ; seulement dans l'Excel → écrite dans la fiche ; des deux côtés → rien n'est écrasé, alerte
  « conflit Excel » (Garder l'outil / Garder l'Excel).
- Les fiches créées dans l'outil sont ajoutées en fin de fichier.
- Une nouvelle ligne de l'Excel crée une fiche, sauf si cette ligne a été écartée de l'outil.

---

## 6 bis. Le suivi au quotidien (sans IA, 29/12/2026)

Aucun appel IA, aucun coût : uniquement des règles de gestion sur les données de l'outil.

| Où | Ce que ça fait | Règle |
|---|---|---|
| Fiche → bloc « Suivi » | Rappels « à rappeler le… » (motif, pour soi ou un collègue) ; viviers de la fiche ; « ✓ Dispo confirmée » | Table `rappels` ; « Dispo confirmée » remet `disponibilite_maj_le` à aujourd'hui, sans changer la disponibilité |
| Fiche → « Notes et contacts » | Chaque note dit Appel, Email, Rendez-vous ou Note | Colonne `notes_consultant.type` (« note » pour les anciennes) ; toute note met à jour le dernier contact, comme avant |
| Accueil → « Ma journée » | Mes rappels du jour et en retard ; nombre de profils envoyés au client sans réponse ; mes missions sans profil envoyé | Mes missions = celles dont je suis responsable et celles à répartir |
| Suivi → Rappels | Mes rappels à faire (ou ceux de toute l'équipe) | Du plus ancien au plus récent ; en retard / aujourd'hui / à venir selon le jour de Paris |
| Suivi → Disponibilités | Se libèrent sous 15 ou 30 jours (date de dispo ou fin de mission) ; à vérifier (pas mise à jour depuis plus de 3 mois, ou jamais) | Mêmes règles que les filtres rapides de l'écran Consultants ; « Ne pas contacter » exclus |
| Suivi → Derniers contacts | Du plus ancien contact au plus récent ; filtre « pas contactés depuis N mois » (rien par défaut) ; jamais contactés | Contact = note sur la fiche, email reçu, changement de suivi sur une mission |
| Suivi → Envoyés au client | Profils « envoyé au client » sans réponse, missions encore actives, les plus anciens envois d'abord | Date d'envoi = dernier passage à « envoyé au client » (fonction `envois_en_attente`) |
| Suivi → Missions sans envoi | Missions ouvertes sans aucun profil envoyé ni retenu, les plus anciennes d'abord | Fonction `missions_sans_envoi` |
| Suivi → Dossiers incomplets | Ce qui manque à chaque fiche | Même règle que le taux de dossiers complets : CV + coordonnées + disponibilité + TJM (fonction `dossiers_incomplets`) |
| Suivi → Doublons | Groupes de fiches : même prénom et nom, même email ou même téléphone, sur toute la base, à chaque ouverture | Fonction `doublons_probables` ; « Comparer » (administrateurs) ouvre la fusion existante |
| Mission → profils suivis | Depuis combien de jours chaque profil est à son étape | Dernier changement d'étape noté (`propositions_historique`), sinon dernière mise à jour |
| Viviers | Listes de consultants nommées et partagées | Tables `viviers`, `viviers_consultants` ; supprimer un vivier (créateur ou admin) ne touche jamais les fiches |

Les listes longues s'affichent par pages de 50 lignes (comme l'écran Consultants).

## 7. Coûts et plafonds IA

- Plafond du mois : **25 $** ; plafond du jour : **4 $** (dépense du jour affichée dans Paramètres → Santé). L'alerte
  « au-delà de 2 $ le jour dans la barre du haut », notée dans les règles, n'a pas été retrouvée dans le code : à vérifier.
- Lot à moitié prix : lecture des CV de nuit, matching, fiches IA Collective.
- Prix normal : CV reçus par email, CV ajoutés à la main, missions Trello, analyses sur clic.
- Modèles : Haiku 5.5 (tout), Sonnet 5.5 (secours si Haiku échoue, analyse approfondie). Jamais Opus.

---

## 8. Les limites

Toutes les limites chiffrées du code sont dans `docs/limites.md` (200, dont 83 techniques). Une limite qui n'y est pas
inscrite bloque la mise en ligne. Les limites écrites dans la base (SQL) ne sont pas encore relevées : celle de
l'empreinte de sens (8 000 caractères) en fait partie.

---

## 9. Ce qui ne colle pas (vérifié, à décider)

| # | Constat | Effet visible |
|---|---|---|
| 1 | **Un CV modifié dans SharePoint n'est jamais relu par l'IA.** Le code note la nouvelle date, mais la fiche IA reste celle de l'ancien fichier (le commentaire du code dit l'inverse). | Compétences et poste d'un CV mis à jour par l'équipe : pas pris en compte. |
| 2 | **La fiche IA et le CV lu au matching peuvent venir de deux CV différents.** Un CV reçu par email remplace la fiche IA ; un Word SharePoint plus récent ne la remplace pas, mais c'est lui que le matching lit. | Poste/compétences affichés ≠ CV noté par le matching. |
| 3 | **L'empreinte de sens ne voit que les 8 000 premiers caractères**, faits de tous les documents mélangés (Word et PDF anonymisé = deux fois le même texte). | Le tri des 200 plus proches repose souvent sur le début d'un seul CV. |
| 4 | **La même fiche de poste est coupée trois fois différemment** : 30 000 caractères pour les critères, 8 000 pour le sens, 6 000 pour la note. 16 missions en cours dépassent 6 000. | La fin de la fiche (souvent les exigences) n'est pas lue au moment de noter. |
| 5 | **Une carte Trello modifiée est relue** (critères + 200 CV renotés), alors que la règle écrite dit « une mission est lue une fois, jamais relue ». | Dépense à chaque modification de carte. |
| 6 | **66 fiches sans coordonnées ni CV** existent (41 venues de l'Excel, 17 saisies à la main, 7 d'une API, 1 annexe), alors qu'elles ont été supprimées le 29/11 ; rien n'empêche d'en recréer. | Doublons du type AMRAOUI. |
| 7 | Pièce jointe Trello de plus de 4 Mo : ignorée sans prévenir. | Mission lue sur sa seule description. |
| 8 | Emails : 25 au plus par heure. | Au-delà, retard d'une heure par paquet de 25. |
