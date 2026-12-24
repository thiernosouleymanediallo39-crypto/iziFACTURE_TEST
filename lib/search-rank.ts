/**
 * Normalise une chaîne (minuscules + suppression des accents) pour des recherches
 * cohérentes en français.
 */
export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Calcule un score de pertinence professionnel pour un champ principal (ex: nom du client).
 * - Pour une recherche à 1 lettre (initiale, ex. "A") :
 *   on privilégie exclusivement les noms ou mots qui COMMENCENT par cette initiale
 *   (évite le bruit de tous les noms qui contiennent simplement la voyelle "a").
 * - Pour 2+ lettres :
 *   1. Correspondance exacte (500)
 *   2. Commence par la recherche (400)
 *   3. Un mot commence par la recherche (300)
 *   4. Contient la recherche (150)
 */
export function scorePrimaryField(text: string, rawQuery: string): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const norm = normalizeSearchText(text);
  if (!norm) return 0;

  if (norm === q) return 500;
  if (norm.startsWith(q)) return 400;

  const words = norm.split(/[\s'-]+/).filter(Boolean);
  if (words.some((w) => w.startsWith(q))) return 300;

  if (q.length === 1) {
    // Pour une seule initiale, on ne remonte pas les occurrences en milieu de mot
    return 0;
  }

  if (norm.includes(q)) return 150;
  return 0;
}

/**
 * Calcule un score secondaire (numéro de facture, email, téléphone, adresse).
 * Toujours classé après une correspondance d'initiale sur le champ principal.
 */
export function scoreSecondaryField(text: string, rawQuery: string): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const norm = normalizeSearchText(text);
  if (!norm) return 0;

  if (norm === q) return 260;
  if (norm.startsWith(q)) return 220;

  if (q.length === 1) return 0;

  if (norm.includes(q)) return 80;
  return 0;
}

/**
 * Filtre et trie une liste selon sa pertinence par rapport à la recherche,
 * tout en préservant l'ordre d'origine à score égal.
 */
export function rankBySearch<T>(
  items: T[],
  rawQuery: string,
  scorer: (item: T, normalizedQuery: string) => number
): T[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return items;

  const scored: Array<{ item: T; score: number; index: number }> = [];
  for (let i = 0; i < items.length; i += 1) {
    const score = scorer(items[i], q);
    if (score > 0) {
      scored.push({ item: items[i], score, index: i });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}
