// Descrição das tabelas usadas pelo motor de CRUD (src/scripts/crud.ts) e pelo formulário (CrudPanel.astro).
export type Opcao = string | [string, string];
export type Campo = {
  n: string; l: string;
  t: 'text' | 'date' | 'datetime' | 'number' | 'select' | 'textarea' | 'checkbox' | 'url';
  req?: boolean; o?: Opcao[]; fonte?: 'categorias'; vazio?: string;
  min?: number; max?: number; step?: number; def?: string;
};
export type Tabela = {
  tabela: string; singular: string; titulo: string; lista: string; vazio: string;
  escopo?: 'atleta'; pk?: string; ordem: [string, boolean];
  colunas: string[]; campos: Campo[]; padroes?: Record<string, unknown>;
};

const nota = (l = 'Nota (0 a 10)', req = false): Campo => ({ n: 'rating', l, t: 'number', min: 0, max: 10, step: 0.5, req });
const obs: Campo = { n: 'notes', l: 'Observações', t: 'textarea' };

export const tabelas: Record<string, Tabela> = {
  jogos: {
    tabela: 'games', singular: 'jogo', escopo: 'atleta', ordem: ['date', false],
    titulo: 'Registrar novo jogo', lista: 'Jogos registrados', vazio: 'Nenhum jogo registrado ainda.',
    colunas: ['date', 'competition', 'opponent', 'result', 'rating'],
    padroes: { goals: 0, assists: 0 },
    campos: [
      { n: 'date', l: 'Data', t: 'date', req: true },
      { n: 'opponent', l: 'Adversário', t: 'text', req: true },
      { n: 'competition', l: 'Competição', t: 'select', o: ['Campeonato', 'Amistoso', 'Copa', 'Outro'] },
      { n: 'result', l: 'Resultado', t: 'select', o: ['Vitória', 'Empate', 'Derrota'] },
      { n: 'minutes', l: 'Minutos jogados', t: 'number', min: 0, max: 120 },
      { n: 'goals', l: 'Gols', t: 'number', min: 0, def: '0' },
      { n: 'assists', l: 'Assistências', t: 'number', min: 0, def: '0' },
      nota('Nota (0 a 10)', true), obs,
    ],
  },
  treinos: {
    tabela: 'trainings', singular: 'treino', escopo: 'atleta', ordem: ['date', false],
    titulo: 'Registrar novo treino', lista: 'Treinos registrados', vazio: 'Nenhum treino registrado ainda.',
    colunas: ['date', 'attendance', 'focus', 'rating'],
    padroes: { focus: 'Geral' },
    campos: [
      { n: 'date', l: 'Data', t: 'date', req: true },
      { n: 'attendance', l: 'Presença', t: 'select', req: true, o: ['Presente', 'Falta justificada', 'Falta'] },
      nota('Desempenho (0 a 10)', true),
      { n: 'focus', l: 'Foco do treino', t: 'text' }, obs,
    ],
  },
  fisico: {
    tabela: 'physical_assessments', singular: 'avaliação', escopo: 'atleta', ordem: ['date', false],
    titulo: 'Registrar avaliação física', lista: 'Avaliações físicas', vazio: 'Nenhuma avaliação registrada ainda.',
    colunas: ['date', 'speed', 'endurance', 'agility', 'strength', 'flexibility'],
    campos: [
      { n: 'date', l: 'Data', t: 'date', req: true },
      { n: 'speed', l: 'Velocidade (0 a 10)', t: 'number', min: 0, max: 10, step: 0.5 },
      { n: 'endurance', l: 'Resistência (0 a 10)', t: 'number', min: 0, max: 10, step: 0.5 },
      { n: 'agility', l: 'Agilidade (0 a 10)', t: 'number', min: 0, max: 10, step: 0.5 },
      { n: 'strength', l: 'Força (0 a 10)', t: 'number', min: 0, max: 10, step: 0.5 },
      { n: 'flexibility', l: 'Flexibilidade (0 a 10)', t: 'number', min: 0, max: 10, step: 0.5 },
      obs,
    ],
  },
  eventos: {
    tabela: 'events', singular: 'compromisso', ordem: ['starts_at', false],
    titulo: 'Novo compromisso na agenda', lista: 'Agenda cadastrada', vazio: 'Nenhum compromisso cadastrado.',
    colunas: ['starts_at', 'kind', 'title', 'category', 'location'],
    campos: [
      { n: 'kind', l: 'Tipo', t: 'select', req: true, o: [['jogo', 'Jogo'], ['treino', 'Treino'], ['participacao', 'Participação especial'], ['evento', 'Evento'], ['acao', 'Ação social']] },
      { n: 'title', l: 'Título', t: 'text', req: true },
      { n: 'starts_at', l: 'Data e hora', t: 'datetime', req: true },
      { n: 'category', l: 'Categoria', t: 'select', fonte: 'categorias', vazio: 'Todas as categorias' },
      { n: 'location', l: 'Local', t: 'text' },
      { n: 'description', l: 'Descrição', t: 'textarea' },
    ],
  },
  posts: {
    tabela: 'posts', singular: 'publicação', ordem: ['published_at', false],
    titulo: 'Nova publicação', lista: 'Publicações', vazio: 'Nenhuma publicação cadastrada.',
    colunas: ['published_at', 'kind', 'title', 'published'],
    campos: [
      { n: 'kind', l: 'Seção', t: 'select', req: true, o: [['imprensa', 'Imprensa'], ['conteudo', 'Conteúdo']] },
      { n: 'title', l: 'Título', t: 'text', req: true },
      { n: 'published_at', l: 'Data', t: 'date', req: true },
      { n: 'url', l: 'Link (matéria, vídeo, post)', t: 'url' },
      { n: 'excerpt', l: 'Resumo', t: 'textarea' },
      { n: 'published', l: 'Publicado no site', t: 'checkbox' },
    ],
  },
  categorias: {
    tabela: 'categories', singular: 'categoria', pk: 'name', ordem: ['sort', true],
    titulo: 'Nova categoria', lista: 'Categorias', vazio: 'Nenhuma categoria cadastrada.',
    colunas: ['name', 'sort'],
    padroes: { sort: 0 },
    campos: [
      { n: 'name', l: 'Nome (ex.: Sub-13)', t: 'text', req: true },
      { n: 'sort', l: 'Ordem na lista', t: 'number', min: 0, def: '0' },
    ],
  },
};
