// Dados da plataforma. SEO, schema, rodapé e páginas institucionais leem este arquivo.
export const site = {
  nome: 'Meninos da Vila Academy',
  clube: 'Santos FC',
  sistema: 'Sistema de Acompanhamento de Desempenho',
  descricao:
    'Plataforma para acompanhar jogos, treinos, evolução física e relatórios de desempenho dos atletas de base da Meninos da Vila Academy, Santos FC, em todas as categorias.',
  // Atleta em destaque: aparece na página inicial, em "Sobre" e na página de agradecimento.
  destaque: {
    nome: 'Nome do Atleta',
    categoria: 'Sub-10',
    posicao: 'Posição',
    foto: '/atleta.svg', // troque por /atleta.jpg (arquivo em public/)
    bio: 'Jovem atleta da base, dedicado aos treinos e apaixonado por futebol. A família e os parceiros acompanham jogos, treinos e a evolução física com transparência.',
  },
  contato: {
    email: 'contato@seu-dominio.com.br',
    whatsapp: '5511999999999',
    whatsappLabel: '(11) 99999-9999',
    instagram: 'https://www.instagram.com/',
    cidade: 'São Paulo, SP',
  },
  formspreeId: import.meta.env.PUBLIC_FORMSPREE_ID ?? 'SEU_ID_FORMSPREE',
  og: '/og.png',
};

export const nav = [
  { href: '/', label: 'Início' },
  { href: '/sobre/', label: 'Sobre' },
  { href: '/atletas/', label: 'Atletas' },
  { href: '/jogos/', label: 'Jogos' },
  { href: '/treinos/', label: 'Treinos' },
  { href: '/acompanhamento-fisico/', label: 'Físico' },
  { href: '/relatorio/', label: 'Relatório' },
  { href: '/patrocinio/', label: 'Patrocínio e apoio' },
  { href: '/convites/', label: 'Convites' },
  { href: '/imprensa/', label: 'Imprensa e conteúdo' },
  { href: '/acoes-eventos/', label: 'Ações e eventos' },
  { href: '/contato/', label: 'Contato' },
];

export const adminNav = [
  { href: '/admin/', label: 'Painel' },
  { href: '/admin/atletas/', label: 'Atletas' },
  { href: '/admin/usuarios/', label: 'Usuários' },
  { href: '/admin/categorias/', label: 'Categorias' },
  { href: '/admin/eventos/', label: 'Agenda' },
  { href: '/admin/conteudo/', label: 'Conteúdo' },
];
