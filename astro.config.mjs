import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';

// Troque pelo endereço final (https://NOME.SUBDOMINIO.workers.dev ou seu domínio próprio).
// É usado em canonical, Open Graph, schema e sitemap.
export default defineConfig({
  site: 'https://seu-dominio.com.br',
  output: 'static', // páginas estáticas; só as rotas com `prerender = false` rodam no servidor (Worker)
  adapter: cloudflare(),
  redirects: { '/atleta': '/atletas/' },
  integrations: [
    sitemap({ filter: (url) => !/\/(obrigado|perfil|login|cadastro|meus-atletas|atleta|admin)(\/|$)/.test(url) }),
  ],
});
