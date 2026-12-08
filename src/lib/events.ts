import { supabase } from './supabase';

export type Evento = { id?: string; kind: string; title: string; starts_at: string; location?: string | null; description?: string | null; category?: string | null };

export const tipos: Record<string, { label: string; cls: string }> = {
  jogo: { label: 'Jogo', cls: 'k-jogo' },
  treino: { label: 'Treino', cls: 'k-treino' },
  participacao: { label: 'Participação especial', cls: 'k-part' },
  evento: { label: 'Evento', cls: 'k-evento' },
  acao: { label: 'Ação social', cls: 'k-acao' },
};

// Exibido apenas enquanto o Supabase não está configurado, para visualizar o layout.
const amostra = (): Evento[] => {
  const d = (dias: number, h: number) => {
    const x = new Date();
    x.setDate(x.getDate() + dias);
    x.setHours(h, 0, 0, 0);
    return x.toISOString();
  };
  return [
    { kind: 'treino', title: 'Treino técnico e tático', starts_at: d(1, 17), location: 'CT da academia', category: 'Sub-10' },
    { kind: 'jogo', title: 'Meninos da Vila x Adversário', starts_at: d(4, 9), location: 'Campo do adversário', description: 'Campeonato, rodada 5.', category: 'Sub-13' },
    { kind: 'participacao', title: 'Participação especial em jogo de base', starts_at: d(9, 10), location: 'Estádio (a confirmar)' },
    { kind: 'evento', title: 'Festival de futebol infantil', starts_at: d(15, 8), location: 'Ginásio municipal' },
    { kind: 'acao', title: 'Ação solidária: arrecadação de chuteiras', starts_at: d(22, 14), location: 'Sede da academia' },
  ];
};

export async function buscarEventos(o: { kinds?: string[]; limit?: number; passados?: boolean; categoria?: string }) {
  if (!supabase) {
    const l = amostra().filter((e) => (!o.kinds?.length || o.kinds.includes(e.kind)) && (!o.categoria || !e.category || e.category === o.categoria));
    return { eventos: l, exemplo: true };
  }
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  let q = supabase.from('events').select('*').order('starts_at', { ascending: !o.passados });
  q = o.passados ? q.lt('starts_at', hoje.toISOString()) : q.gte('starts_at', hoje.toISOString());
  if (o.kinds?.length) q = q.in('kind', o.kinds);
  if (o.categoria) q = q.or(`category.is.null,category.eq.${o.categoria}`);
  if (o.limit) q = q.limit(o.limit);
  const { data, error } = await q;
  if (error) return { eventos: [] as Evento[], exemplo: false, erro: error.message };
  return { eventos: (data ?? []) as Evento[], exemplo: false };
}
