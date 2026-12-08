import { supabase } from '../lib/supabase';
import { sessao } from '../lib/auth';
import { meusAtletas, preencherCategorias, atletaAtivoId, definirAtleta } from '../lib/atleta';
import { esc, slugify, mensagem, erroPT, enviarFoto, AVISO_BANCO } from '../lib/util';

// Cadastro e gestão de atletas. modo="meu": responsável/treinador (RLS limita aos seus atletas).
// modo="admin": administrador vê todos e gerencia vínculos de responsáveis e treinadores.
export async function iniciarAtletas(root: HTMLElement) {
  const admin = root.dataset.modo === 'admin';
  const form = root.querySelector('#form-atleta') as HTMLFormElement;
  const tbody = root.querySelector('tbody') as HTMLElement;
  const status = form.querySelector('.status');
  const cancelar = form.querySelector('[data-cancelar]') as HTMLButtonElement;
  const prev = root.querySelector('[data-foto-prev]') as HTMLImageElement;
  const filtroCat = root.querySelector('[data-filtro-cat]') as HTMLSelectElement | null;
  const busca = root.querySelector('[data-busca]') as HTMLInputElement | null;
  const boxVinc = root.querySelector('[data-vinculos]') as HTMLElement | null;
  const msg = (t: string, e = false) => mensagem(status, t, e);
  let lista: any[] = [];
  let editando: any = null;

  await preencherCategorias(root);
  if (!supabase) { msg(AVISO_BANCO, true); return; }

  async function carregar() {
    if (!(await sessao())) return;
    lista = await meusAtletas();
    desenhar();
  }

  function desenhar() {
    const ativo = atletaAtivoId();
    const cat = filtroCat?.value ?? '';
    const q = (busca?.value ?? '').toLowerCase();
    const v = lista.filter((a) => (!cat || a.category === cat) && (!q || a.name.toLowerCase().includes(q)));
    tbody.innerHTML = v.length
      ? v.map((a) => `<tr><td><img class="mini-foto" src="${esc(a.photo_url || '/atleta.svg')}" alt="" width="40" height="40"></td>` +
          `<td>${esc(a.name)}${a.id === ativo ? ' <span class="selo">ativo</span>' : ''}</td><td>${esc(a.category)}</td><td>${esc(a.position || '–')}</td><td>${a.is_public ? 'Sim' : 'Não'}</td>` +
          `<td class="acoes-linha"><button type="button" class="btn btn-mini" data-usar="${a.id}">Acompanhar</button><button type="button" class="btn btn-mini btn-claro" data-edit="${a.id}">Editar</button><button type="button" class="btn btn-mini btn-vermelho" data-del="${a.id}">Excluir</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="vazio">Nenhum atleta cadastrado ainda. Preencha o formulário acima.</td></tr>';
  }

  function limpar() {
    editando = null;
    form.reset();
    prev.src = '/atleta.svg';
    cancelar.hidden = true;
    if (boxVinc) boxVinc.hidden = true;
    (form.querySelector('[type=submit]') as HTMLElement).textContent = 'Cadastrar atleta';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = form.elements as any;
    const dados: any = {
      name: f.name.value.trim(),
      birth_date: f.birth_date.value || null,
      category: f.category.value,
      position: f.position.value.trim() || null,
      bio: f.bio.value.trim() || null,
      is_public: f.is_public.checked,
    };
    if (!dados.name || !dados.category) { msg('Informe nome e categoria.', true); return; }
    const arquivo: File | undefined = f.foto.files?.[0];
    try {
      const id = editando?.id ?? crypto.randomUUID();
      if (editando) {
        const { error } = await supabase!.from('athletes').update(dados).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase!.from('athletes').insert({ ...dados, id, slug: `${slugify(dados.name)}-${id.slice(0, 4)}` });
        if (error) throw error;
      }
      if (arquivo) {
        const url = await enviarFoto('athlete-photos', id, arquivo);
        const { error } = await supabase!.from('athletes').update({ photo_url: url }).eq('id', id);
        if (error) throw error;
      }
      if (!atletaAtivoId()) definirAtleta(id);
      msg(editando ? 'Atleta atualizado.' : 'Atleta cadastrado. Ele já pode ser acompanhado nas páginas de jogos, treinos e físico.');
      limpar();
      carregar();
    } catch (err) { msg('Não foi possível salvar: ' + erroPT(err), true); }
  });

  (form.elements.namedItem('foto') as HTMLInputElement).addEventListener('change', (e) => {
    const a = (e.target as HTMLInputElement).files?.[0];
    if (a) prev.src = URL.createObjectURL(a);
  });
  cancelar.addEventListener('click', () => { limpar(); msg(''); });
  filtroCat?.addEventListener('change', desenhar);
  busca?.addEventListener('input', desenhar);

  tbody.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.usar) {
      definirAtleta(b.dataset.usar);
      desenhar();
      msg('Atleta selecionado. Abra Jogos, Treinos, Físico ou Relatório para acompanhá-lo.');
    } else if (b.dataset.edit) {
      editando = lista.find((a) => a.id === b.dataset.edit);
      const f = form.elements as any;
      f.name.value = editando.name; f.birth_date.value = editando.birth_date ?? ''; f.category.value = editando.category;
      f.position.value = editando.position ?? ''; f.bio.value = editando.bio ?? ''; f.is_public.checked = editando.is_public;
      prev.src = editando.photo_url || '/atleta.svg';
      cancelar.hidden = false;
      (form.querySelector('[type=submit]') as HTMLElement).textContent = 'Salvar alterações';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (boxVinc) { boxVinc.hidden = false; carregarVinculos(); }
    } else if (b.dataset.del) {
      const a = lista.find((x) => x.id === b.dataset.del);
      if (!confirm(`Excluir ${a.name}? Isso apaga também todos os jogos, treinos e avaliações deste atleta. Não dá para desfazer.`)) return;
      const { error } = await supabase!.from('athletes').delete().eq('id', a.id);
      if (error) msg('Não foi possível excluir: ' + erroPT(error), true);
      else { if (atletaAtivoId() === a.id) localStorage.removeItem('atleta-ativo'); msg('Atleta excluído.'); carregar(); }
    }
  });

  // ----- vínculos (somente admin) -----
  async function carregarVinculos() {
    if (!boxVinc || !editando) return;
    const ul = boxVinc.querySelector('ul') as HTMLElement;
    const { data, error } = await supabase!.from('athlete_members').select('user_id, relation, profiles(full_name, email)').eq('athlete_id', editando.id);
    if (error) { ul.innerHTML = `<li class="erro">${esc(erroPT(error))}</li>`; return; }
    ul.innerHTML = (data ?? []).length
      ? (data as any[]).map((m) => `<li><span><strong>${esc(m.profiles?.full_name || 'Sem nome')}</strong> (${esc(m.profiles?.email ?? '')}), ${m.relation === 'treinador' ? 'treinador' : 'responsável'}</span><button type="button" class="btn btn-mini btn-vermelho" data-rm="${m.user_id}">Remover</button></li>`).join('')
      : '<li>Nenhuma conta vinculada.</li>';
  }

  boxVinc?.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest('button[data-rm]') as HTMLElement | null;
    if (!b || !editando) return;
    const { error } = await supabase!.from('athlete_members').delete().eq('athlete_id', editando.id).eq('user_id', b.dataset.rm!);
    if (error) mensagem(boxVinc.querySelector('.status'), erroPT(error), true);
    else carregarVinculos();
  });

  boxVinc?.querySelector('form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const st = boxVinc.querySelector('.status');
    const { error } = await supabase!.rpc('admin_vincular', { p_athlete: editando.id, p_email: (f.elements.namedItem('email') as any).value, p_relation: (f.elements.namedItem('relation') as any).value });
    if (error) mensagem(st, erroPT(error), true);
    else { mensagem(st, 'Conta vinculada.'); f.reset(); carregarVinculos(); }
  });

  window.addEventListener('sessao-pronta', carregar);
  carregar();
}
