import { supabase } from '../lib/supabase';
import { sessao } from '../lib/auth';
import { esc, dataBR, mensagem, erroPT } from '../lib/util';

const papeis: [string, string][] = [['responsavel', 'Responsável'], ['treinador', 'Treinador'], ['admin', 'Administrador']];

export async function iniciarDashboard(root: HTMLElement) {
  if (!supabase || !(await sessao())) return;
  const conta = async (t: string, f?: (q: any) => any) => {
    let q: any = supabase!.from(t).select('*', { count: 'exact', head: true });
    if (f) q = f(q);
    return (await q).count ?? 0;
  };
  const agora = new Date().toISOString();
  const [atl, usr, prox, jg, tr, fs] = await Promise.all([
    conta('athletes'), conta('profiles'), conta('events', (q) => q.gte('starts_at', agora)),
    conta('games'), conta('trainings'), conta('physical_assessments'),
  ]);
  const { data: lista } = await supabase.from('athletes').select('category, is_public');
  const porCat: Record<string, number> = {};
  (lista ?? []).forEach((a: any) => (porCat[a.category] = (porCat[a.category] ?? 0) + 1));
  const publicos = (lista ?? []).filter((a: any) => a.is_public).length;
  const { data: recentes } = await supabase.from('profiles').select('full_name,email,role,created_at').order('created_at', { ascending: false }).limit(5);
  const kpi = (n: number, l: string) => `<div><dt>${l}</dt><dd>${n}</dd></div>`;
  root.innerHTML = `<dl class="kpis">${kpi(atl, 'Atletas')}${kpi(publicos, 'Perfis públicos')}${kpi(usr, 'Contas')}${kpi(prox, 'Compromissos futuros')}${kpi(jg, 'Jogos registrados')}${kpi(tr, 'Treinos registrados')}${kpi(fs, 'Avaliações físicas')}</dl>
    <div class="duas-col"><section class="bloco"><h2>Atletas por categoria</h2>${Object.keys(porCat).length ? `<table><thead><tr><th>Categoria</th><th>Atletas</th></tr></thead><tbody>${Object.entries(porCat).sort((a, b) => a[0].localeCompare(b[0], 'pt', { numeric: true })).map(([c, n]) => `<tr><td>${esc(c)}</td><td>${n}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhum atleta cadastrado.</p>'}</section>
    <section class="bloco"><h2>Últimos cadastros</h2><table><thead><tr><th>Nome</th><th>E-mail</th><th>Desde</th></tr></thead><tbody>${(recentes ?? []).map((u: any) => `<tr><td>${esc(u.full_name || '–')}</td><td>${esc(u.email)}</td><td>${dataBR(u.created_at)}</td></tr>`).join('')}</tbody></table></section></div>`;
}

export async function iniciarUsuarios(root: HTMLElement) {
  const tbody = root.querySelector('tbody') as HTMLElement;
  const st = root.querySelector('.status');
  const busca = root.querySelector('[data-busca]') as HTMLInputElement;
  if (!supabase || !(await sessao())) return;
  let lista: any[] = [];
  const desenhar = () => {
    const q = busca.value.toLowerCase();
    const v = lista.filter((u) => !q || `${u.full_name} ${u.email}`.toLowerCase().includes(q));
    tbody.innerHTML = v.length ? v.map((u) =>
      `<tr><td>${esc(u.full_name || '–')}</td><td>${esc(u.email)}</td><td>${dataBR(u.created_at)}</td>` +
      `<td><select data-uid="${u.id}" aria-label="Papel de ${esc(u.full_name || u.email)}">${papeis.map(([v2, l]) => `<option value="${v2}" ${u.role === v2 ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`).join('')
      : '<tr><td colspan="4" class="vazio">Nenhuma conta encontrada.</td></tr>';
  };
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
  if (error) { mensagem(st, erroPT(error), true); return; }
  lista = data ?? [];
  desenhar();
  busca.addEventListener('input', desenhar);
  tbody.addEventListener('change', async (e) => {
    const sel = e.target as HTMLSelectElement;
    if (!sel.dataset.uid) return;
    const { error: er } = await supabase!.rpc('admin_set_role', { p_user: sel.dataset.uid, p_role: sel.value });
    if (er) { mensagem(st, erroPT(er), true); const u = lista.find((x) => x.id === sel.dataset.uid); sel.value = u.role; }
    else { lista.find((x) => x.id === sel.dataset.uid).role = sel.value; mensagem(st, 'Papel atualizado.'); }
  });
}
