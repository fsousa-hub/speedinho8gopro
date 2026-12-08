import { supabase } from '../lib/supabase';
import { sessao } from '../lib/auth';
import { atletaAtivo, preencherCategorias } from '../lib/atleta';
import { esc, dataBR, mensagem, erroPT, AVISO_BANCO } from '../lib/util';

const p2 = (n: number) => String(n).padStart(2, '0');
const paraInputLocal = (v: string) => {
  const d = new Date(v);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

export async function iniciarCrud(root: HTMLElement) {
  const cfg = JSON.parse(root.dataset.config!);
  const pk: string = cfg.pk ?? 'id';
  const escopo = cfg.escopo === 'atleta';
  const form = root.querySelector('form') as HTMLFormElement;
  const corpo = root.querySelector('tbody') as HTMLElement;
  const resumoEl = root.querySelector('[data-resumo]');
  const status = form.querySelector('.status');
  const cancelar = form.querySelector('[data-cancelar]') as HTMLButtonElement;
  let linhas: any[] = [];
  let editando: any = null;
  let atletaId: string | null = null;
  const msg = (t: string, e = false) => mensagem(status, t, e);
  const travar = (b: boolean) => form.querySelectorAll<HTMLElement>('input,select,textarea,button').forEach((el: any) => (el.disabled = b));

  await preencherCategorias(form);
  if (!supabase) { msg(AVISO_BANCO, true); travar(true); return; }

  const campo = (n: string) => cfg.campos.find((c: any) => c.n === n);
  const fmt = (c: any, v: any) => {
    if (v === null || v === undefined || v === '') return '–';
    if (c?.t === 'date') return dataBR(v);
    if (c?.t === 'datetime') return new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    if (c?.t === 'checkbox') return v ? 'Sim' : 'Não';
    if (c?.t === 'select' && Array.isArray(c.o)) {
      const par = c.o.find((o: any) => Array.isArray(o) && o[0] === v);
      if (par) return esc(par[1]);
    }
    return esc(v);
  };

  function desenhar() {
    corpo.innerHTML = linhas.length
      ? linhas.map((r, i) =>
          `<tr>${cfg.colunas.map((n: string) => `<td class="${r[n] === 'Vitória' ? 'pos' : r[n] === 'Derrota' ? 'neg' : ''}">${fmt(campo(n), r[n])}</td>`).join('')}` +
          `<td class="acoes-linha"><button type="button" class="btn btn-mini" data-edit="${i}">Editar</button><button type="button" class="btn btn-mini btn-vermelho" data-del="${i}">Excluir</button></td></tr>`).join('')
      : `<tr><td colspan="${cfg.colunas.length + 1}" class="vazio">${esc(cfg.vazio)}</td></tr>`;
    if (resumoEl) resumoEl.textContent = resumo();
  }

  function resumo() {
    const n = linhas.length;
    const soma = (k: string) => linhas.reduce((s, r) => s + Number(r[k] ?? 0), 0);
    const med = (k: string) => (n ? (soma(k) / n).toFixed(1) : '0.0');
    if (cfg.tabela === 'games') return `Jogos: ${n} | Média: ${med('rating')} | Gols: ${soma('goals')} | Assistências: ${soma('assists')}`;
    if (cfg.tabela === 'trainings') return `Treinos: ${n} | Presença: ${linhas.filter((r) => r.attendance === 'Presente').length}/${n} | Média: ${med('rating')}`;
    if (cfg.tabela === 'physical_assessments') return `Avaliações: ${n} | Médias: velocidade ${med('speed')}, resistência ${med('endurance')}, agilidade ${med('agility')}, força ${med('strength')}, flexibilidade ${med('flexibility')}`;
    return `${n} registro(s)`;
  }

  async function carregar() {
    if (!(await sessao())) return;
    let q = supabase!.from(cfg.tabela).select('*');
    if (escopo) {
      atletaId = (await atletaAtivo())?.id ?? null;
      if (!atletaId) { linhas = []; desenhar(); travar(true); msg('Cadastre ou selecione um atleta para começar.'); return; }
      travar(false);
      q = q.eq('athlete_id', atletaId);
    }
    const { data, error } = await q.order(cfg.ordem[0], { ascending: cfg.ordem[1] });
    if (error) { msg('Não foi possível carregar: ' + erroPT(error), true); return; }
    linhas = data ?? [];
    desenhar();
  }

  function limpar() {
    editando = null;
    form.reset();
    cancelar.hidden = true;
    (form.querySelector('[type=submit]') as HTMLElement).textContent = `Salvar ${cfg.singular}`;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reg: any = {};
    for (const c of cfg.campos) {
      const el = form.elements.namedItem(c.n) as any;
      if (c.t === 'checkbox') { reg[c.n] = el.checked; continue; }
      const v = (el.value ?? '').trim();
      reg[c.n] = v === '' ? null : c.t === 'number' ? Number(v) : c.t === 'datetime' ? new Date(v).toISOString() : v;
    }
    for (const [k, d] of Object.entries(cfg.padroes ?? {})) if (reg[k] === null || reg[k] === undefined) reg[k] = d;
    if (escopo && editando === null) reg.athlete_id = atletaId;
    const { error } = editando !== null
      ? await supabase!.from(cfg.tabela).update(reg).eq(pk, editando)
      : await supabase!.from(cfg.tabela).insert(reg);
    if (error) { msg('Não foi possível salvar: ' + erroPT(error), true); return; }
    msg(editando !== null ? 'Registro atualizado.' : 'Registro salvo.');
    limpar();
    carregar();
  });

  cancelar.addEventListener('click', () => { limpar(); msg(''); });

  corpo.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.edit !== undefined) {
      const r = linhas[Number(b.dataset.edit)];
      editando = r[pk];
      for (const c of cfg.campos) {
        const el = form.elements.namedItem(c.n) as any;
        if (!el) continue;
        if (c.t === 'checkbox') el.checked = !!r[c.n];
        else el.value = r[c.n] === null || r[c.n] === undefined ? '' : c.t === 'datetime' ? paraInputLocal(r[c.n]) : r[c.n];
      }
      cancelar.hidden = false;
      (form.querySelector('[type=submit]') as HTMLElement).textContent = 'Salvar alterações';
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (b.dataset.del !== undefined) {
      const r = linhas[Number(b.dataset.del)];
      if (!confirm('Excluir este registro de forma permanente?')) return;
      const { error } = await supabase!.from(cfg.tabela).delete().eq(pk, r[pk]);
      if (error) msg('Não foi possível excluir: ' + erroPT(error), true);
      else { msg('Registro excluído.'); carregar(); }
    }
  });

  window.addEventListener('atleta-mudou', () => { limpar(); carregar(); });
  window.addEventListener('sessao-pronta', carregar);
  carregar();
}
