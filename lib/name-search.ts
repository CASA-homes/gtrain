// Player name search used by the boards: case and accent blind, matches anywhere in the short name ("J. Soutar") or
// the full name ("Jake Soutar"), so a first name, a surname or both all find him.
export const normName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'.]/g, '').replace(/\s+/g, ' ').trim();
export function nameMatch(q: string, ...names: (string | null | undefined)[]) {
  const s = normName(q);
  if (!s) return true;
  return names.some((n) => !!n && normName(n).includes(s));
}
