import { plural } from './labels';

/** Structured data for a script element. */
export const jsonLd = (...items: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': items }).replace(/</g, '\\u003c');

/** Path from the home page to a page. Each entry has a name and an address on the site. */
export function breadcrumbs(site: URL | string, trail: [name: string, path: string][]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: new URL(path, site).href })),
  };
}

export const itemList = (name: string, items: { name: string; url: string }[]) => ({
  '@type': 'ItemList', name, numberOfItems: items.length,
  itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, ...item })),
});

/** Cuts text at the end of a word. Search results show about 155 characters. */
export function clip(text: string, max = 155): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/[\s,.]+\S*$/, '')}…`;
}

export function cityDescription(city: string, clubs: string[], tracks: number): string {
  if (!clubs.length) return clip(`Where to run on a track in ${city}: ${plural(tracks, 'running track')} on a map, with access, size and directions.`);
  return clip(`${plural(clubs.length, 'club')} with weekly track workouts in ${city} and ${plural(tracks, 'running track')} on a map. Days, times and visitor rules for ${clubs.join(', ')}.`);
}
