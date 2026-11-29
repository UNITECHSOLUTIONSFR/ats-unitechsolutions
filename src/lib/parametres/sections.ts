/** Sections de l'écran Paramètres (réservé aux administrateurs). */
export interface Section { href: string; titre: string; texte: string; groupe: "Équipe" | "Données" | "Automatisations" | "Conformité"; icone: string; /** Étiquette en haut à droite de la carte (vraie information, jamais un chiffre inventé). */ etiquette?: string }

/** Couleur de chaque thème (pastille d'icône et liseré). */
export const COULEURS: Record<Section["groupe"], { fond: string; texte: string; liseré: string }> = {
  "Équipe": { fond: "from-marque-500 to-marque-700", texte: "text-marque-600", liseré: "bg-marque-600" },
  "Données": { fond: "from-sky-400 to-cyan-600", texte: "text-sky-600", liseré: "bg-sky-500" },
  "Automatisations": { fond: "from-violet-400 to-indigo-600", texte: "text-violet-600", liseré: "bg-violet-500" },
  "Conformité": { fond: "from-emerald-400 to-teal-600", texte: "text-emerald-600", liseré: "bg-emerald-500" },
};

export const SECTIONS: Section[] = [
  { etiquette: "Rôles admin / recruteur", href: "/parametres/utilisateurs", titre: "Utilisateurs et droits", texte: "Inviter l'équipe, choisir les rôles, retirer un accès en un clic.", groupe: "Équipe", icone: "👥" },
  { etiquette: "Code à 6 chiffres", href: "/parametres/securite", titre: "Double authentification", texte: "Protéger votre compte administrateur avec un code à 6 chiffres.", groupe: "Équipe", icone: "🔐" },
  { etiquette: "Par personne et par jour", href: "/parametres/activite", titre: "Activité de l'équipe", texte: "Recherches, fiches consultées et ajoutées, par personne et par jour.", groupe: "Données", icone: "📈" },
  { etiquette: "Lecture seule", href: "/parametres/trello", titre: "Trello", texte: "Aperçu de la lecture du tableau des missions (lecture seule).", groupe: "Données", icone: "▦" },
  { etiquette: ".xlsx", href: "/parametres/import", titre: "Import d'un fichier Excel", texte: "Ajouter le contenu d'un fichier à la base, sans rien écraser.", groupe: "Données", icone: "📥" },
  { etiquette: "Word + PDF", href: "/parametres/cv", titre: "CV SharePoint", texte: "CV Word et PDF anonymisés, rattachement manuel à une fiche.", groupe: "Données", icone: "📄" },
  { etiquette: "Claude Haiku 5.5", href: "/parametres/analyse-cv", titre: "Analyse des CV", texte: "Lecture des CV par l'IA : compétences, expérience, résumé.", groupe: "Données", icone: "✨" },
  { etiquette: "recrutement@", href: "/parametres/emails", titre: "Candidatures email", texte: "Emails reçus sur recrutement@ et ce que l'outil en a fait.", groupe: "Automatisations", icone: "✉️" },
  { etiquette: "Tout tourne-t-il ?", href: "/parametres/sante", titre: "Bilan de santé", texte: "Tout tourne-t-il ? Derniers passages, erreurs, coûts, cas à vérifier.", groupe: "Automatisations", icone: "🩺" },
  { etiquette: "Planificateur Supabase", href: "/parametres/synchronisations", titre: "Synchronisations", texte: "Excel, CV et emails : passages automatiques et lancement à la main.", groupe: "Automatisations", icone: "🔄" },
  { etiquette: "Rappel 30 et 7 jours", href: "/parametres/echeances", titre: "Échéances des secrets", texte: "Dates d'expiration des accès (Microsoft, IA, Supabase…) : rappel 30 et 7 jours avant.", groupe: "Automatisations", icone: "⏰" },
  { etiquette: "Plafond du mois", href: "/parametres/couts", titre: "Coûts et réglages", texte: "Dépenses d'IA du mois, plafond, pondérations du matching.", groupe: "Automatisations", icone: "💶" },
  { etiquette: "24 mois", href: "/parametres/rgpd", titre: "RGPD : purge à 24 mois", texte: "Personnes sans contact depuis 24 mois, export et effacement.", groupe: "Conformité", icone: "🛡️" },
  { etiquette: "Traçabilité", href: "/parametres/journal", titre: "Journal d'accès", texte: "Qui a consulté, modifié, exporté ou supprimé quelle fiche, et quand.", groupe: "Conformité", icone: "📜" },
];
