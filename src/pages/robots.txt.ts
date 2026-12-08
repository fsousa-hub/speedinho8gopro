import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) =>
  new Response(
    `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /perfil/\nDisallow: /meus-atletas/\nDisallow: /obrigado/\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\nSitemap: ${new URL('sitemap-atletas.xml', site).href}\n`,
    { headers: { 'Content-Type': 'text/plain' } }
  );
