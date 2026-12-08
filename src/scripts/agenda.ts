import { buscarEventos, tipos, type Evento } from '../lib/events';
import { preencherCategorias } from '../lib/atleta';
import { esc } from '../lib/util';

export async function iniciarAgenda(root: HTMLElement) {
  const kinds = root.dataset.kinds?.split(',').filter(Boolean);
  const limit = root.dataset.limit ? Number(root.dataset.limit) : undefined;
  const passados = root.dataset.passados === 'true';
  const compacto = root.dataset.compacto === 'true';
  const comSchema = root.dataset.schema === 'true';
  const caixa = root.closest('.agenda-box') as HTMLElement;
  const selCat = caixa.querySelector('select[data-cat]') as HTMLSelectElement | null;
  let todos: Evento[] = [];
  let exemplo = false;
  let filtro = '';

  if (selCat) { await preencherCategorias(caixa); selCat.addEventListener('change', carregar); }

  async function carregar() {
    root.setAttribute('aria-busy', 'true');
    const r = await buscarEventos({ kinds, limit, passados, categoria: selCat?.value || undefined });
    todos = r.eventos;
    exemplo = r.exemplo;
    desenhar();
    if (comSchema && !exemplo) schema();
    root.removeAttribute('aria-busy');
  }

  function item(e: Evento) {
    const t = tipos[e.kind] ?? tipos.evento;
    const d = new Date(e.starts_at);
    const dia = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `<li class="evento ${t.cls}"><time class="data" datetime="${esc(e.starts_at)}"><span class="dia">${d.getDate()}</span><span class="mes">${d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span></time>` +
      `<div class="info"><span class="tag">${t.label}${e.category ? ', ' + esc(e.category) : ''}</span><strong>${esc(e.title)}</strong>` +
      `<span class="meta">${dia} às ${hora}${e.location ? ', ' + esc(e.location) : ''}</span>` +
      `${e.description && !compacto ? `<p>${esc(e.description)}</p>` : ''}</div></li>`;
  }

  function desenhar() {
    const lista = filtro ? todos.filter((e) => e.kind === filtro) : todos;
    if (!lista.length) {
      root.innerHTML = '<p class="vazio">Nenhum compromisso por aqui ainda. Volte em breve.</p>';
      return;
    }
    let html = '';
    if (compacto) html = `<ol class="agenda compacta">${lista.map(item).join('')}</ol>`;
    else {
      const meses = new Map<string, Evento[]>();
      for (const e of lista) {
        const m = new Date(e.starts_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        meses.set(m, [...(meses.get(m) ?? []), e]);
      }
      meses.forEach((es, m) => (html += `<h3 class="mes-titulo">${m}</h3><ol class="agenda">${es.map(item).join('')}</ol>`));
    }
    root.innerHTML = html + (exemplo ? '<p class="nota">Exemplos de demonstração. Configure o Supabase para exibir a agenda real.</p>' : '');
  }

  function schema() {
    root.ownerDocument.getElementById('ld-eventos')?.remove();
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.id = 'ld-eventos';
    s.textContent = JSON.stringify(todos.map((e) => ({
      '@context': 'https://schema.org', '@type': 'SportsEvent', name: e.title, startDate: e.starts_at,
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      ...(e.location ? { location: { '@type': 'Place', name: e.location, address: e.location } } : {}),
      ...(e.description ? { description: e.description } : {}),
      organizer: { '@type': 'SportsOrganization', name: 'Meninos da Vila Academy' },
    }))).replace(/</g, '\\u003c');
    document.head.appendChild(s);
  }

  caixa.querySelectorAll<HTMLButtonElement>('[data-filtro]').forEach((b) =>
    b.addEventListener('click', () => {
      filtro = b.dataset.filtro ?? '';
      caixa.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenhar();
    }));

  carregar();
}
