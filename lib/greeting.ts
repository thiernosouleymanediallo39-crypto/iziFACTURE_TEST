/**
 * Salutation du tableau de bord : le nom est omis s'il est vide.
 */
export function getGreeting(fullName: string): string {
  return `Assalamu alaikum ${fullName.trim()}`.trimEnd();
}
