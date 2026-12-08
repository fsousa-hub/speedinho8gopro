import { supabase } from './supabase';

export const CATEGORIAS_PADRAO = Array.from({ length: 14 }, (_, i) => `Sub-${i + 7}`);
const CHAVE = 'atleta-ativo';

export async function listarCategorias(): Promise<string[]> {
  if (!supabase) return CATEGORIAS_PADRAO;
  const { data } = await supabase.from('categories').select('name').order('sort').order('name');
  return data?.length ? data.map((c: any) => c.name) : CATEGORIAS_PADRAO;
}

// RLS decide: responsável/treinador vê os seus atletas; admin vê todos.
export async function meusAtletas(): Promise<any[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('athletes').select('*').order('name');
  return data ?? [];
}

export const atletaAtivoId = () => localStorage.getItem(CHAVE);

export function definirAtleta(id: string) {
  localStorage.setItem(CHAVE, id);
  window.dispatchEvent(new CustomEvent('atleta-mudou', { detail: id }));
}

export async function atletaAtivo(): Promise<any | null> {
  const lista = await meusAtletas();
  if (!lista.length) return null;
  const id = atletaAtivoId();
  const achado = lista.find((a) => a.id === id) ?? lista[0];
  if (achado.id !== id) localStorage.setItem(CHAVE, achado.id);
  return achado;
}

export function idade(nasc?: string | null) {
  if (!nasc) return null;
  const d = new Date(nasc + 'T00:00:00');
  const h = new Date();
  let a = h.getFullYear() - d.getFullYear();
  if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) a--;
  return a;
}

// Preenche <select data-fonte="categorias"> (com opção inicial opcional).
export async function preencherCategorias(raiz: ParentNode = document) {
  const selects = raiz.querySelectorAll<HTMLSelectElement>('select[data-fonte="categorias"]');
  if (!selects.length) return;
  const cats = await listarCategorias();
  selects.forEach((s) => {
    const atual = s.value;
    const ini = s.dataset.vazio !== undefined ? `<option value="">${s.dataset.vazio}</option>` : '';
    s.innerHTML = ini + cats.map((c) => `<option value="${c}">${c}</option>`).join('');
    if (atual) s.value = atual;
  });
}
