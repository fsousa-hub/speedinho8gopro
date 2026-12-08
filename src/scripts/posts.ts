import { supabase } from '../lib/supabase';
import { esc, dataBR } from '../lib/util';

const amostra: Record<string, any[]> = {
  imprensa: [{ title: 'Exemplo: atleta da base é destaque em campeonato', excerpt: 'Cadastre notícias reais no painel administrativo (Conteúdo).', published_at: new Date().toISOString().slice(0, 10) }],
  conteudo: [{ title: 'Exemplo: bastidores do treino da semana', excerpt: 'Vídeos, artigos e posts publicados no painel aparecem aqui.', published_at: new Date().toISOString().slice(0, 10) }],
};

export async function iniciarPosts(root: HTMLElement) {
  const kind = root.dataset.kind ?? 'imprensa';
  let lista: any[] = amostra[kind];
  let exemplo = true;
  if (supabase) {
    const { data } = await supabase.from('posts').select('*').eq('kind', kind).eq('published', true).order('published_at', { ascending: false }).limit(12);
    lista = data ?? [];
    exemplo = false;
  }
  root.innerHTML = lista.length
    ? lista.map((p) => `<article class="post"><time datetime="${esc(p.published_at)}">${dataBR(p.published_at)}</time><h3>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</h3>${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}</article>`).join('') + (exemplo ? '<p class="nota">Exemplo de demonstração.</p>' : '')
    : '<p class="vazio">Em breve, novas publicações.</p>';
}
