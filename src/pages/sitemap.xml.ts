import type { APIRoute } from 'astro';
import { loadCities } from '../lib/cities';

/** All pages, for search engines. */
export const GET: APIRoute = async ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const paths = ['/', '/contact/', '/terms/', ...(await loadCities()).flatMap(({ id, groups }) => [`/${id}/`, ...groups.map((g) => `/${id}/${g.id}/`)])];
  const urls = paths.map((path) => `<url><loc>${new URL(base + path, site).href}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
