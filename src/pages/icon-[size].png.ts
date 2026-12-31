import { readFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
import type { APIRoute } from 'astro';

export const getStaticPaths = () => [96, 180].map((size) => ({ params: { size: String(size) } }));

/** The icon as an image, for search results and phones that do not use SVG. */
export const GET: APIRoute = async ({ params }) => {
  const image = new Resvg(await readFile('public/favicon.svg', 'utf8'), { fitTo: { mode: 'width', value: Number(params.size) } });
  return new Response(new Uint8Array(image.render().asPng()), { headers: { 'Content-Type': 'image/png' } });
};
