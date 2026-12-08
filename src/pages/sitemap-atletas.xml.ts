import type { APIRoute } from 'astro';
import { listarPublicos } from '../lib/publico';

export const prerender = false; // sempre atualizado com os perfis públicos do momento

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL('https://seu-dominio.com.br');
  const urls = (await listarPublicos())
    .map((a) => `<url><loc>${new URL(`/atleta/${encodeURIComponent(a.slug)}/`, base).href}</loc></url>`)
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, s-maxage=3600' } }
  );
};
