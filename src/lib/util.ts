export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export const dataBR = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('pt-BR');

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function mensagem(el: Element | null, texto: string, erro = false) {
  if (!el) return;
  el.textContent = texto;
  el.className = 'status ' + (erro ? 'erro' : 'ok');
}

export const AVISO_BANCO =
  'Banco de dados não configurado. Defina PUBLIC_SUPABASE_URL e PUBLIC_SUPABASE_ANON_KEY (veja o README).';

// Traduz erros comuns do Supabase/Postgres para mensagens claras.
export function erroPT(e: any): string {
  const m = String(e?.message ?? e ?? '');
  if (/row-level security|permission denied/i.test(m)) return 'Você não tem permissão para esta ação.';
  if (/violates foreign key/i.test(m)) return 'Este item está em uso e não pode ser removido ou alterado.';
  if (/duplicate key/i.test(m)) return 'Já existe um registro com estes dados.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).';
  if (/already registered/i.test(m)) return 'Este e-mail já está cadastrado. Use "Entrar".';
  return m;
}

export async function enviarFoto(bucket: string, pasta: string, arquivo: File) {
  const { supabase } = await import('./supabase');
  if (!supabase) throw new Error('Banco não configurado.');
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  if (arquivo.size > 3 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 3 MB.');
  const ext = (arquivo.name.split('.').pop() || 'jpg').toLowerCase();
  const caminho = `${pasta}/foto.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(caminho, arquivo, { upsert: true, contentType: arquivo.type });
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(caminho).data.publicUrl + '?v=' + Date.now();
}
