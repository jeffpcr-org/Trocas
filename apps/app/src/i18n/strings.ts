/**
 * Interface text, pt-BR.
 *
 * Kept out of the components so wording can be reviewed in one file and so a second language, if it
 * ever comes, is a new file of the same shape rather than a hunt through every screen.
 */
export const strings = {
  appName: 'Trocas',
  tagline: 'Troca de serviços entre vizinhos',

  home: {
    title: 'Bem-vindo ao Trocas',
    intro:
      'Ofereça o que você sabe fazer, peça ajuda no que precisa. Aqui a moeda é a reputação, não o dinheiro.',
    upcomingTitle: 'Em construção',
    upcoming: [
      { title: 'Mural', description: 'Ofertas e pedidos de serviço do seu condomínio.' },
      { title: 'Minhas trocas', description: 'Acompanhe cada troca, do pedido à avaliação.' },
      { title: 'Perfil', description: 'Suas habilidades e sua reputação entre os vizinhos.' },
    ],
  },

  health: {
    title: 'Status da API',
    checking: 'Verificando conexão…',
    online: 'API online',
    degraded: 'API com problemas',
    offline: 'API indisponível',
    database: 'Banco de dados',
    databaseOk: 'Conectado',
    databaseDown: 'Inacessível',
    identityMode: 'Modo de identidade',
    address: 'Endereço',
    retry: 'Tentar novamente',
  },

  devMode: {
    title: 'Ferramenta de desenvolvimento',
    body: 'Identidade simulada (modo mock): não há autenticação real. Nunca use este modo em produção.',
  },

  notFound: {
    title: 'Página não encontrada',
    body: 'O endereço que você abriu não existe.',
    back: 'Voltar para o início',
  },
} as const;
