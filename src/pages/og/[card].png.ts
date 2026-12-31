import { Resvg } from '@resvg/resvg-js';
import type { APIRoute } from 'astro';
import { cardSvg } from '../../lib/card';
import { loadCities } from '../../lib/cities';

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export async function getStaticPaths() {
  const cities = await loadCities();
  return [
    { params: { card: 'home' }, props: { title: ['Find a track', 'session in', 'a new city'], facts: `${cities.length} cities` } },
    ...cities.map(({ id, city, groups, tracks }) => ({
      params: { card: id },
      props: { title: ['Run on a', 'track in', ...lines(city.name)], facts: [groups.length && count(groups.length, 'club'), count(tracks.length, 'track')].filter(Boolean).join('  ·  ') },
    })),
  ];
}

/** Puts a long city name on two lines. */
function lines(name: string): string[] {
  const words = name.split(' ');
  return name.length > 11 && words.length > 1 ? [words.slice(0, -1).join(' '), words.at(-1)!] : [name];
}

export const GET: APIRoute = ({ props }) => {
  const image = new Resvg(cardSvg(props.title, props.facts), {
    font: { fontFiles: ['src/assets/BarlowCondensed-Bold.ttf'], loadSystemFonts: false, defaultFontFamily: 'Barlow Condensed' },
  });
  return new Response(new Uint8Array(image.render().asPng()), { headers: { 'Content-Type': 'image/png' } });
};
