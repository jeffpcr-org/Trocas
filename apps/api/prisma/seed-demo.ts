/**
 * Demo content for the development database: listings, exchanges, chat and reviews, so the app has
 * something to show on the first launch.
 *
 *   npm run db:seed:demo
 *
 * Kept apart from `seed.ts` on purpose. `seed.ts` is the *platform's* data — condominiums, units and
 * people — and the integration suite reseeds it on every run and asserts on it (for instance that no
 * resident has reviews yet). Demo content is Trocas' own data and belongs only in the database a person
 * looks at, never in the one the tests reset.
 *
 * Idempotent: it looks for the first listing of each condominium and does nothing if it is already
 * there, so running it twice never duplicates the board. It needs `npm run db:seed` first.
 *
 * Everything is synthetic, written for the persona users in the mock CSVs (`usr_clara`, `usr_joao`,
 * `usr_bruno`, `usr_ana`) and a few fillers. Both condominiums get the same story on purpose: it is
 * what lets the demo switch from one to the other and show that neither sees the other.
 */
import process from 'node:process';
import { loadDatabaseConfig } from '../src/bootstrap/env.js';
import { createDatabase, type Database } from '../src/infra/database.js';

const CONDOMINIUMS = ['condo_torres_60', 'condo_ruas_60'] as const;

type CategorySlug =
  | 'home-repairs'
  | 'technology'
  | 'languages'
  | 'tutoring'
  | 'care'
  | 'cooking'
  | 'crafts'
  | 'housekeeping';

interface ListingSeed {
  key: string;
  author: string;
  kind: 'offer' | 'request';
  category: CategorySlug;
  title: string;
  description: string;
}

const LISTINGS: readonly ListingSeed[] = [
  {
    key: 'joao-carpentry',
    author: 'usr_joao',
    kind: 'offer',
    category: 'home-repairs',
    title: 'Marcenaria e pequenos reparos em móveis',
    description:
      'Marceneiro aposentado, 20 anos de prédio. Conserto portas de armário, gavetas emperradas, ' +
      'monto e ajusto móveis. Combino o dia e levo minhas ferramentas.',
  },
  {
    key: 'clara-shelf',
    author: 'usr_clara',
    kind: 'request',
    category: 'home-repairs',
    title: 'Preciso de ajuda para montar uma estante',
    description:
      'Comprei uma estante de seis prateleiras e não tenho as ferramentas certas. ' +
      'Posso ajudar em troca com informática ou celular.',
  },
  {
    key: 'bruno-english',
    author: 'usr_bruno',
    kind: 'offer',
    category: 'languages',
    title: 'Conversação em inglês, nível intermediário',
    description:
      'Trabalho com clientes internacionais e posso praticar conversação por uma hora, ' +
      'à noite ou no fim de semana. Prefiro combinar pelo chat.',
  },
  {
    key: 'ana-organising',
    author: 'usr_ana',
    kind: 'offer',
    category: 'housekeeping',
    title: 'Organização de armários e closets',
    description:
      'Ajudo a separar, dobrar e reorganizar armários. Em uma tarde dá para resolver um closet pequeno.',
  },
  {
    key: 'clara-it',
    author: 'usr_clara',
    kind: 'offer',
    category: 'technology',
    title: 'Ajuda com computador, wi-fi e celular',
    description:
      'Trabalho com tecnologia em casa. Configuro roteador, resolvo lentidão no computador ' +
      'e ajudo a passar fotos e contatos para um celular novo.',
  },
  {
    key: 'viz03-dogs',
    author: 'usr_viz_03',
    kind: 'offer',
    category: 'care',
    title: 'Passeio com cães no fim da tarde',
    description: 'Tenho um cachorro e passeio com mais um sem problema, de segunda a sexta.',
  },
  {
    key: 'viz07-hem',
    author: 'usr_viz_07',
    kind: 'request',
    category: 'crafts',
    title: 'Alguém para ajustar a barra de duas calças?',
    description: 'Preciso encurtar duas calças sociais. Não tenho máquina de costura.',
  },
  {
    key: 'viz12-cakes',
    author: 'usr_viz_12',
    kind: 'offer',
    category: 'cooking',
    title: 'Bolos e doces caseiros por encomenda',
    description:
      'Faço bolo de aniversário e docinhos para festas pequenas. Aceito troca por serviços.',
  },
  {
    key: 'viz20-maths',
    author: 'usr_viz_20',
    kind: 'request',
    category: 'tutoring',
    title: 'Procuro reforço de matemática para o ensino médio',
    description: 'Meu filho está no segundo ano e precisa de ajuda com funções e geometria.',
  },
];

type Status = 'requested' | 'scheduled' | 'completed';

interface ExchangeSeed {
  listing: string;
  /** The person who asked for the service on an offer, or who is helping on a request. */
  initiator: string;
  status: Status;
  /** Score the initiator gave the listing's author, if reviewed. */
  initiatorReview?: { score: number; comment: string };
  /** Score the listing's author gave the initiator, if reviewed. */
  authorReview?: { score: number; comment: string };
  messages?: readonly { from: 'initiator' | 'author'; body: string }[];
  place?: string;
}

const EXCHANGES: readonly ExchangeSeed[] = [
  // Seu João's reputation: three reviews, so it reads as established.
  {
    listing: 'joao-carpentry',
    initiator: 'usr_viz_01',
    status: 'completed',
    initiatorReview: {
      score: 5,
      comment: 'Resolveu a porta do armário em meia hora. Muito atencioso.',
    },
    authorReview: { score: 5, comment: 'Vizinha pontual e simpática.' },
  },
  {
    listing: 'joao-carpentry',
    initiator: 'usr_viz_02',
    status: 'completed',
    initiatorReview: { score: 5, comment: 'Gaveta como nova.' },
  },
  {
    listing: 'joao-carpentry',
    initiator: 'usr_viz_04',
    status: 'completed',
    initiatorReview: { score: 4, comment: 'Bom serviço, só atrasou um pouco.' },
  },
  // Completed, and Clara has not reviewed yet — the demo of "Avaliar".
  {
    listing: 'joao-carpentry',
    initiator: 'usr_clara',
    status: 'completed',
    authorReview: { score: 5, comment: 'A Clara explicou direitinho o que precisava.' },
  },
  // Waiting for Clara to answer — the demo of "Aceitar".
  {
    listing: 'clara-it',
    initiator: 'usr_bruno',
    status: 'requested',
    messages: [
      {
        from: 'initiator',
        body: 'Oi, Clara! Meu notebook está muito lento. Consegue dar uma olhada?',
      },
    ],
  },
  // Agreed, with a date and a chat — the demo of "Confirmar".
  {
    listing: 'bruno-english',
    initiator: 'usr_clara',
    status: 'scheduled',
    place: 'Hall de entrada',
    messages: [
      { from: 'initiator', body: 'Oi, Bruno! Queria praticar conversação, pode ser na quinta?' },
      { from: 'author', body: 'Pode sim. Às 19h no hall de entrada?' },
      { from: 'initiator', body: 'Combinado, até lá!' },
    ],
  },
  // Bruno has one review: a reputation still forming.
  {
    listing: 'bruno-english',
    initiator: 'usr_viz_05',
    status: 'completed',
    initiatorReview: { score: 5, comment: 'Aula leve e útil.' },
  },
];

/** What each persona says about themselves, so public profiles are not empty on the first demo. */
const PROFILES: readonly {
  user: string;
  bio: string;
  skills: readonly { slug: string; note?: string }[];
}[] = [
  {
    user: 'usr_joao',
    bio: 'Marceneiro aposentado, moro aqui há 20 anos. Gosto de ver móvel bem consertado.',
    skills: [
      { slug: 'carpentry', note: 'Portas, gavetas e móveis de madeira maciça' },
      { slug: 'furniture-assembly' },
      { slug: 'painting' },
    ],
  },
  {
    user: 'usr_clara',
    bio: 'Trabalho com tecnologia em casa e me mudei há pouco. Quero conhecer os vizinhos.',
    skills: [{ slug: 'computer-help' }, { slug: 'home-network' }, { slug: 'english' }],
  },
  {
    user: 'usr_bruno',
    bio: 'Rotina corrida, resolvo tudo pelo celular. Troco inglês por qualquer ajuda prática.',
    skills: [
      { slug: 'english', note: 'Conversação, nível intermediário' },
      { slug: 'mobile-support' },
    ],
  },
  {
    user: 'usr_ana',
    bio: 'Síndica do condomínio. Também posso ajudar com organização de espaços.',
    skills: [{ slug: 'organising' }],
  },
];

/**
 * Bio and skills for the personas. Only fills what is empty, so a resident who edited their own
 * profile is never overwritten by a re-run.
 */
async function seedProfiles(database: Database, condominiumId: string): Promise<void> {
  const skills = new Map(
    (await database.skill.findMany({ select: { id: true, slug: true } })).map((s) => [
      s.slug,
      s.id,
    ]),
  );

  for (const profile of PROFILES) {
    const user = await database.user.findFirst({
      where: { condominiumId, externalUserId: profile.user },
      select: { id: true, profile: { select: { bio: true } }, skills: { select: { id: true } } },
    });
    if (user === null) continue;

    if (user.profile?.bio === null || user.profile?.bio === undefined) {
      await database.residentProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, condominiumId, bio: profile.bio, showsUnit: false },
        update: { bio: profile.bio },
      });
    }

    if (user.skills.length === 0) {
      await database.userSkill.createMany({
        data: profile.skills.flatMap((entry) => {
          const skillId = skills.get(entry.slug);
          return skillId === undefined
            ? []
            : [{ condominiumId, userId: user.id, skillId, note: entry.note ?? null }];
        }),
      });
    }
  }
}

/**
 * A few notices from the manager, one of them already taken down so the manager's list shows both
 * states. Created only when the condominium has no notice yet, so a re-run never adds duplicates and
 * never resurrects one the manager took down.
 */
async function seedNotices(database: Database, condominiumId: string): Promise<void> {
  const existing = await database.notice.count({ where: { condominiumId } });
  if (existing > 0) return;

  const manager = await database.user.findFirst({
    where: { condominiumId, role: 'manager' },
    select: { id: true },
  });
  if (manager === null) return;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const notices = [
    {
      title: 'Bem-vindos ao Trocas!',
      body:
        'A partir de hoje, os moradores podem oferecer o que sabem fazer e pedir ajuda aos vizinhos. ' +
        'Aqui a moeda é a reputação, não o dinheiro. Publique seu primeiro anúncio no Mural.',
      publishedAt: new Date(now - 3 * day),
      unpublishedAt: null,
    },
    {
      title: "Manutenção da caixa d'água",
      body:
        "Na próxima terça, das 9h às 12h, o abastecimento pode oscilar por causa da limpeza da caixa d'água. " +
        'Agradecemos a compreensão.',
      publishedAt: new Date(now - 1 * day),
      unpublishedAt: null,
    },
    {
      title: 'Assembleia adiada',
      body: 'A assembleia de sábado foi adiada. A nova data será informada em breve.',
      publishedAt: new Date(now - 6 * day),
      unpublishedAt: new Date(now - 5 * day),
    },
  ];

  for (const notice of notices) {
    await database.notice.create({
      data: { condominiumId, authorId: manager.id, ...notice },
    });
  }
}

async function seedCondominium(database: Database, externalId: string): Promise<string> {
  const condominium = await database.condominium.findUnique({
    where: { externalId },
    select: { id: true, name: true },
  });
  if (condominium === null) {
    throw new Error(`${externalId} is not seeded. Run "npm run db:seed" first.`);
  }

  const users = new Map(
    (
      await database.user.findMany({
        where: { condominiumId: condominium.id },
        select: { id: true, externalUserId: true },
      })
    ).map((user) => [user.externalUserId, user.id]),
  );
  const userId = (external: string): string => {
    const id = users.get(external);
    if (id === undefined) throw new Error(`${externalId}: no seed user ${external}`);
    return id;
  };

  const first = LISTINGS[0];
  if (first === undefined) throw new Error('No demo listings are defined.');
  const already = await database.listing.count({
    where: { condominiumId: condominium.id, authorId: userId(first.author), title: first.title },
  });
  await seedProfiles(database, condominium.id);
  await seedNotices(database, condominium.id);

  if (already > 0) return `${condominium.name}: demo content already present, left as it is`;

  const categories = new Map(
    (await database.category.findMany({ select: { id: true, slug: true } })).map((c) => [
      c.slug,
      c.id,
    ]),
  );

  const listingIds = new Map<string, { id: string; author: string; kind: 'offer' | 'request' }>();
  for (const seed of LISTINGS) {
    const categoryId = categories.get(seed.category);
    if (categoryId === undefined) throw new Error(`Category ${seed.category} is not seeded.`);

    const created = await database.listing.create({
      data: {
        condominiumId: condominium.id,
        authorId: userId(seed.author),
        categoryId,
        kind: seed.kind,
        title: seed.title,
        description: seed.description,
        status: 'active',
      },
      select: { id: true },
    });
    listingIds.set(seed.key, { id: created.id, author: seed.author, kind: seed.kind });
  }

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  for (const seed of EXCHANGES) {
    const listing = listingIds.get(seed.listing);
    if (listing === undefined) throw new Error(`Unknown demo listing ${seed.listing}`);

    // On an offer the initiator asks for the service; on a request the initiator is the helper.
    const initiatorIsRequester = listing.kind === 'offer';
    const initiatorId = userId(seed.initiator);
    const authorId = userId(listing.author);
    const completed = seed.status === 'completed';
    const scheduled = seed.status !== 'requested';
    const confirmedAt = new Date(now - 2 * day);

    const exchange = await database.exchange.create({
      data: {
        condominiumId: condominium.id,
        listingId: listing.id,
        requesterId: initiatorIsRequester ? initiatorId : authorId,
        providerId: initiatorIsRequester ? authorId : initiatorId,
        status: seed.status,
        scheduledFor: scheduled ? new Date(completed ? now - 3 * day : now + 3 * day) : null,
        place: scheduled ? (seed.place ?? 'Hall de entrada') : null,
        requesterConfirmedAt: completed ? confirmedAt : null,
        providerConfirmedAt: completed ? confirmedAt : null,
        completedAt: completed ? confirmedAt : null,
      },
      select: { id: true },
    });

    for (const [index, message] of (seed.messages ?? []).entries()) {
      await database.exchangeMessage.create({
        data: {
          condominiumId: condominium.id,
          exchangeId: exchange.id,
          authorId: message.from === 'initiator' ? initiatorId : authorId,
          body: message.body,
          createdAt: new Date(now - (10 - index) * 60 * 1000),
        },
      });
    }

    const reviews = [
      { review: seed.initiatorReview, from: initiatorId, to: authorId },
      { review: seed.authorReview, from: authorId, to: initiatorId },
    ];
    for (const { review, from, to } of reviews) {
      if (review === undefined) continue;
      await database.review.create({
        data: {
          condominiumId: condominium.id,
          exchangeId: exchange.id,
          authorId: from,
          subjectId: to,
          score: review.score,
          comment: review.comment,
          editableUntil: new Date(now - day),
        },
      });
    }
  }

  return `${condominium.name}: ${LISTINGS.length} listings, ${EXCHANGES.length} exchanges`;
}

async function main(): Promise<void> {
  const database = createDatabase(
    loadDatabaseConfig(),
    process.env['TROCAS_PRISMA_DATABASE'] ?? undefined,
  );

  try {
    for (const externalId of CONDOMINIUMS) {
      console.log(await seedCondominium(database, externalId));
    }
  } finally {
    await database.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('\nDemo seed failed.\n');
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
