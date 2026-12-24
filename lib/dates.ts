/**
 * Formate une date ISO (YYYY-MM-DD) au format jour/mois/année (JJ/MM/AAAA).
 * Exemple : "2026-12-14" -> "14/12/2026"
 */
export function formatDateDMY(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
}
