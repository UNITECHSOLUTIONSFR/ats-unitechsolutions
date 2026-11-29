# Plus tard (refonte visuelle du 29/11/2026)

Éléments des maquettes **visibles dans l'outil mais pas encore actifs** (décisions 2c, 2e, 2f et 3 du 29/11/2026).
Dans l'interface : grisés, étiquette « Bientôt » ; un clic affiche « Fonction prévue, pas encore active »
(composant `src/app/(app)/bientot.tsx`). Aucun chiffre inventé : une valeur inconnue s'affiche « — ».

Chaque ligne est à coder plus tard, **après accord de l'utilisatrice** (méthode, coût, ce qu'elle verra).

| Écran | Élément | Ce qu'il faudrait | Décision |
|---|---|---|---|
| Statistiques | Délai moyen avant 1er envoi | Déjà calculé ; s'affiche « — » tant qu'aucun profil n'est envoyé au client | 2c |
| Recherche | Type de contrat (freelance / CDI) | Information absente des fiches aujourd'hui | 3 |
| Emails | Journal des délivrabilités, quota restant | Dépend de l'envoi par Exchange (pas encore branché) | 3 |
| Emails | Taux de réponse des modèles | Dépend de l'envoi par Exchange | 3 |
| Emails | Tester le connecteur | Dépend de l'envoi par Exchange | 3 |
| Emails | Envoyer un test à moi-même | Envoi d'un email d'essai à l'utilisateur connecté | 2f |
| Aide | Revoir le guide pas à pas | Visite guidée (à voir plus tard, dit l'utilisatrice le 29/11) | 3 |
| Recherche | Filtre « type de contrat » | Champ créé le 29/11 (demandé sur la fiche) ; filtre à ajouter | 3 |

Volontairement **non repris** des maquettes (décision 4 : afficher la vérité) : « SecNumCloud / Île-de-France »
(la base est chez Supabase à Londres), « Llama / Claude 3.5 » (l'outil utilise Claude Haiku 5.5 et Sonnet 5.5),
« OCR » (les CV scannés ne sont pas lus), « Nouvelle mission » (les missions viennent uniquement de Trello),
« précision 98,4 % », « support sous 15 minutes », « 14 / 20 utilisateurs ».

Fait le 29/11/2026 (soir) : missions urgentes (date limite ≤ 2 jours), statistiques par période, export Excel, rapport PDF, taux de dossiers complets, export de la configuration, recherche et PDF de l'aide.
