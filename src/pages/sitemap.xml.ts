import type { APIRoute } from 'astro';
import { loadCities } from '../lib/cities';

/** All pages, for search engines. */
export const GET: APIRoute = async ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  // The date is the last check of the club, or of the most recent club in the city.
  const pages: [path: string, date?: string][] = [['/'], ['/contact/'], ['/terms/'], ...(await loadCities()).flatMap(({ id, groups }): [string, string?][] => [
    [`/${id}/`, groups.map((g) => g.lastChecked).sort().at(-1)],
    ...groups.map((g): [string, string] => [`/${id}/${g.id}/`, g.lastChecked]),
  ])];
  const urls = pages.map(([path, date]) => `<url><loc>${new URL(base + path, site).href}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
