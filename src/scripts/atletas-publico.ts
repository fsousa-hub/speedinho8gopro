import { supabase } from '../lib/supabase';
import { preencherCategorias } from '../lib/atleta';
import { esc } from '../lib/util';

// Vitrine (lista): lê a view public_athletes (apenas atletas marcados como públicos, sem dados sensíveis).
export async function iniciarVitrine(root: HTMLElement) {
  const sel = document.querySelector('select[data-cat-vitrine]') as HTMLSelectElement | null;
  if (sel) { await preencherCategorias(document); sel.addEventListener('change', carregar); }
  const limite = root.dataset.limit ? Number(root.dataset.limit) : 60;
  async function carregar() {
    if (!supabase) { root.innerHTML = '<p class="vazio">Conecte o Supabase para listar atletas.</p>'; return; }
    let q = supabase.from('public_athletes').select('*').order('name').limit(limite);
    if (sel?.value) q = q.eq('category', sel.value);
    const { data } = await q;
    root.innerHTML = data?.length
      ? data.map((a: any) => `<a class="atleta-card" href="/atleta/${encodeURIComponent(a.slug)}/"><img src="${esc(a.photo_url || '/atleta.svg')}" alt="Foto de ${esc(a.name)}" width="300" height="400" loading="lazy"><strong>${esc(a.name)}</strong><span>${esc(a.category)}${a.position ? ', ' + esc(a.position) : ''}</span></a>`).join('')
      : '<p class="vazio">Nenhum perfil público ainda. Responsáveis podem ativar a publicação em Meus atletas.</p>';
  }
  carregar();
}
