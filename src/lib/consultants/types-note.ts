/** Types d'une note d'équipe (journal des contacts, 29/12/2026). « note » = simple note, la valeur des notes déjà écrites. */
export const TYPES_NOTE = ["appel", "email", "rendez_vous", "note"] as const;
export type TypeNote = (typeof TYPES_NOTE)[number];
export const LIBELLES_TYPE_NOTE: Record<TypeNote, string> = { appel: "📞 Appel", email: "✉ Email", rendez_vous: "🤝 Rendez-vous", note: "📝 Note" };
