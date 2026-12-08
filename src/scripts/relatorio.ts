import { Chart, registerables } from 'chart.js';
import { supabase } from '../lib/supabase';
import { sessao } from '../lib/auth';
import { atletaAtivo, idade } from '../lib/atleta';
import { esc, dataBR, AVISO_BANCO } from '../lib/util';

Chart.register(...registerables);
const COR = { verde: '#006633', preto: '#000000', vermelho: '#cc0000', cinza: '#555555', claro: '#66bb6a', azul: '#0056b3' };
let graficos: Chart[] = [];

export async function iniciarRelatorio(root: HTMLElement) {
  async function montar() {
    graficos.forEach((g) => g.destroy());
    graficos = [];
    if (!supabase) { root.innerHTML = `<p class="aviso">${AVISO_BANCO}</p>`; return; }
    if (!(await sessao())) return;
    const a = await atletaAtivo();
    if (!a) { root.innerHTML = '<p class="vazio">Cadastre ou selecione um atleta para gerar o relatório.</p>'; return; }
    const q = (t: string) => supabase!.from(t).select('*').eq('athlete_id', a.id).order('date');
    const [j, t, f] = await Promise.all([q('games'), q('trainings'), q('physical_assessments')]);
    const jogos = j.data ?? [], treinos = t.data ?? [], fisico = f.data ?? [];
    const med = (l: any[], k: string) => (l.length ? l.reduce((s, r) => s + Number(r[k] ?? 0), 0) / l.length : 0);
    const soma = (l: any[], k: string) => l.reduce((s, r) => s + Number(r[k] ?? 0), 0);
    const cont = (l: any[], k: string, v: string) => l.filter((r) => r[k] === v).length;
    const pres = treinos.length ? Math.round((cont(treinos, 'attendance', 'Presente') / treinos.length) * 100) : 0;
    const anos = idade(a.birth_date);
    const vazio = (n: number) => (n ? '' : '<p class="vazio">Sem registros ainda.</p>');

    root.innerHTML = `
      <section class="rel-dados bloco"><img src="${esc(a.photo_url || '/atleta.svg')}" alt="Foto de ${esc(a.name)}" width="120" height="160">
        <div><h3>${esc(a.name)}</h3><dl class="ficha">
          <dt>Categoria</dt><dd>${esc(a.category)}</dd>
          <dt>Posição</dt><dd>${esc(a.position || '–')}</dd>
          <dt>Nascimento</dt><dd>${a.birth_date ? dataBR(a.birth_date) + (anos !== null ? ` (${anos} anos)` : '') : '–'}</dd>
          <dt>Emitido em</dt><dd>${new Date().toLocaleDateString('pt-BR')}</dd></dl></div></section>
      <dl class="kpis">
        <div><dt>Jogos</dt><dd>${jogos.length}</dd></div><div><dt>Nota média</dt><dd>${med(jogos, 'rating').toFixed(1)}</dd></div>
        <div><dt>Gols</dt><dd>${soma(jogos, 'goals')}</dd></div><div><dt>Assistências</dt><dd>${soma(jogos, 'assists')}</dd></div>
        <div><dt>Treinos</dt><dd>${treinos.length}</dd></div><div><dt>Presença</dt><dd>${pres}%</dd></div>
        <div><dt>Nota média treinos</dt><dd>${med(treinos, 'rating').toFixed(1)}</dd></div></dl>
      <h3>Desempenho em jogos</h3>${vazio(jogos.length)}
      <div class="graficos"><div class="grafico"><h4>Evolução das notas</h4><div class="cv"><canvas id="g-jogos"></canvas></div></div>
        <div class="grafico"><h4>Resultados</h4><div class="cv"><canvas id="g-res"></canvas></div></div></div>
      <h3>Treinos</h3>${vazio(treinos.length)}
      <div class="graficos"><div class="grafico"><h4>Evolução das notas</h4><div class="cv"><canvas id="g-treinos"></canvas></div></div>
        <div class="grafico"><h4>Presença</h4><div class="cv"><canvas id="g-pres"></canvas></div></div></div>
      <h3>Avaliação física</h3>${vazio(fisico.length)}
      <div class="graficos"><div class="grafico"><h4>Média por capacidade</h4><div class="cv"><canvas id="g-radar"></canvas></div></div>
        <div class="grafico"><h4>Evolução ao longo do tempo</h4><div class="cv"><canvas id="g-fisico"></canvas></div></div></div>`;

    const rot = (l: any[]) => l.map((r) => new Date(r.date + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    const el = (id: string) => document.getElementById(id) as HTMLCanvasElement;
    const opt: any = { maintainAspectRatio: false };
    const linha = (id: string, l: any[], cor: string) =>
      graficos.push(new Chart(el(id), { type: 'line', data: { labels: rot(l), datasets: [{ label: 'Nota', data: l.map((r) => r.rating), borderColor: cor, backgroundColor: cor + '22', fill: true, tension: 0.25 }] }, options: { ...opt, scales: { y: { min: 0, max: 10 } }, plugins: { legend: { display: false } } } }));
    if (jogos.length) {
      linha('g-jogos', jogos, COR.verde);
      graficos.push(new Chart(el('g-res'), { type: 'doughnut', data: { labels: ['Vitórias', 'Empates', 'Derrotas'], datasets: [{ data: [cont(jogos, 'result', 'Vitória'), cont(jogos, 'result', 'Empate'), cont(jogos, 'result', 'Derrota')], backgroundColor: [COR.verde, COR.cinza, COR.vermelho] }] }, options: opt }));
    }
    if (treinos.length) {
      linha('g-treinos', treinos, COR.preto);
      graficos.push(new Chart(el('g-pres'), { type: 'doughnut', data: { labels: ['Presentes', 'Justificadas', 'Faltas'], datasets: [{ data: [cont(treinos, 'attendance', 'Presente'), cont(treinos, 'attendance', 'Falta justificada'), cont(treinos, 'attendance', 'Falta')], backgroundColor: [COR.verde, COR.claro, COR.vermelho] }] }, options: opt }));
    }
    if (fisico.length) {
      const ks = [['speed', 'Velocidade'], ['endurance', 'Resistência'], ['agility', 'Agilidade'], ['strength', 'Força'], ['flexibility', 'Flexibilidade']];
      graficos.push(new Chart(el('g-radar'), { type: 'radar', data: { labels: ks.map((k) => k[1]), datasets: [{ label: 'Média', data: ks.map((k) => +med(fisico, k[0]).toFixed(1)), borderColor: COR.verde, backgroundColor: 'rgba(0,102,51,.2)' }] }, options: { ...opt, scales: { r: { min: 0, max: 10 } }, plugins: { legend: { display: false } } } }));
      const cores = [COR.verde, COR.vermelho, COR.preto, COR.azul, COR.claro];
      graficos.push(new Chart(el('g-fisico'), { type: 'line', data: { labels: rot(fisico), datasets: ks.map((k, i) => ({ label: k[1], data: fisico.map((r: any) => r[k[0]]), borderColor: cores[i], tension: 0.25 })) }, options: { ...opt, scales: { y: { min: 0, max: 10 } } } }));
    }
  }

  document.getElementById('btn-imprimir')?.addEventListener('click', () => window.print());
  window.addEventListener('atleta-mudou', montar);
  window.addEventListener('sessao-pronta', montar);
  montar();
}
