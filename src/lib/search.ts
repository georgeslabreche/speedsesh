export interface SearchCity { id: string; name: string; areas: string[] }

/** Lower-case words without accents or punctuation. */
const words = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** True when each typed word is the start of a different word in the name, in the same order. */
function matches(name: string, typed: string[]): boolean {
  let next = 0;
  for (const word of words(name)) if (next < typed.length && word.startsWith(typed[next])) next += 1;
  return next === typed.length;
}

const initials = (name: string) => words(name).map((w) => w[0]).join('');

/** Ids of the cities that match. Neighborhoods count only when no city name matches. */
export function searchCities(cities: SearchCity[], text: string): string[] {
  const typed = words(text);
  const byName = cities.filter(({ name }) => matches(name, typed) || (typed.length === 1 && typed[0].length > 1 && initials(name) === typed[0]));
  const found = byName.length ? byName : cities.filter(({ areas }) => areas.some((area) => matches(area, typed)));
  return found.map(({ id }) => id);
}
