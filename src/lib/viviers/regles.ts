/** Nom d'un vivier : espaces en trop retirés ; vide ou plus de 80 caractères = refusé (même règle que la base). */
export function nomVivier(brut: string): string | null {
  const nom = brut.replace(/\s+/g, " ").trim();
  return nom && nom.length <= 80 ? nom : null;
}
