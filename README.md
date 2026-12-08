# Meninos da Vila Academy: plataforma de acompanhamento de atletas

Astro + TypeScript + Supabase (Auth, PostgreSQL, Storage) + Formspree. Site estático; a lógica roda no navegador com a chave pública do Supabase, e a segurança vem das políticas RLS do banco.

## 1. Supabase
1. Crie um projeto em supabase.com.
2. SQL Editor > cole `supabase/schema.sql` > Run (pode rodar de novo sem erro).
3. Authentication > URL Configuration: defina **Site URL** (seu domínio) e adicione `http://localhost:4321/**` em Redirect URLs.
4. Cadastre-se pelo site e, no SQL Editor, torne sua conta administradora:
   `update public.profiles set role = 'admin' where email = 'seu-email@exemplo.com';`
5. Project Settings > API: copie a URL e a chave **anon**.

## 2. Formspree
Crie um formulário em formspree.io e copie o código após `/f/`. O site envia por AJAX e redireciona para `/obrigado/`.

## 3. Rodar localmente
```
cp .env.example .env   # preencha as 3 variáveis
npm install
npm run dev            # http://localhost:4321
```
Antes de publicar: edite `src/config.ts` (nome, contatos, atleta em destaque) e substitua `public/atleta.svg` e `public/og.png`.

## 4. Publicar na Cloudflare (plano gratuito, Workers)
O site é estático; apenas os perfis públicos `/atleta/<slug>/` e o `sitemap-atletas.xml` rodam no Worker, com título, descrição, Open Graph e schema `Person` reais para o Google.

**Opção A: pelo painel (deploy automático a cada push)**
1. Suba o projeto para um repositório no GitHub.
2. Cloudflare > Workers & Pages > Create > Import a repository. Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
3. Em Settings > Build > **Variables**, crie `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` e `PUBLIC_FORMSPREE_ID`. Elas são embutidas no build; depois de alterar, faça um novo deploy.
4. Edite `site` em `astro.config.mjs` para o endereço final: `https://NOME.SUBDOMINIO.workers.dev` ou seu domínio próprio (Settings > Domains & Routes).

**Opção B: pelo computador**
```
npx wrangler login
npm run deploy         # astro build && wrangler deploy (as variáveis vêm do seu .env)
```

**Depois do primeiro deploy**
- Supabase > Authentication > URL Configuration: defina Site URL e inclua o endereço da Cloudflare em Redirect URLs (por exemplo `https://seu-dominio.com.br/**`). Sem isso, o link do e-mail de confirmação e de redefinição de senha não volta para o site.
- Search Console: envie `sitemap-index.xml` e `sitemap-atletas.xml`.

**Se o deploy falhar com "Enviando o diretório _worker.js"**: confirme que o arquivo `public/.assetsignore` (com `_worker.js` e `_routes.json`) está no repositório. Ele impede que o código do servidor seja publicado como arquivo público, sem desativar os perfis dinâmicos. O campo `name` do `wrangler.jsonc` deve ser igual ao nome do Worker criado na Cloudflare.

## Como o acesso funciona
| Papel | Pode |
|---|---|
| Responsável | Cadastrar seus atletas; registrar jogos, treinos e avaliações; ver relatório |
| Treinador | Igual, nos atletas a que for vinculado; gerenciar agenda |
| Administrador | Tudo: atletas, usuários e papéis, vínculos, categorias, agenda, conteúdo |

- Cada atleta tem perfil e registros próprios; quem cria o atleta já fica vinculado a ele.
- Registros de desempenho são privados (RLS). O perfil público é opcional e usa a view `public_athletes` (sem data de nascimento completa).
- Categorias (Sub-7 a Sub-20 já cadastradas) são editáveis em Admin > Categorias.
- Importação do backup do sistema antigo: Minha conta > Backup.

## Limites conhecidos
- `@astrojs/cloudflare` está na versão 12, que acompanha o Astro 5. Se você atualizar o Astro para a versão 6, atualize o adaptador para a 13 (veja o guia de upgrade do Astro).
- Não foi possível rodar `npm install`/`astro build` no ambiente em que o projeto foi gerado (sem internet): faça o primeiro build localmente e me envie qualquer erro.
