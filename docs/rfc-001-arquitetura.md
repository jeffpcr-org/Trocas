# Trocas — RFC

**RFC-001 — Arquitetura do módulo Trocas**
**Autor:** time de desenvolvimento · **PO:** Jefferson de Padua Coelho Ribeiro
**Status:** 🟡 Proposta — aguardando decisão do time até o fim da Sprint 1
**Versão:** 1.1 — 25/09/2026 (emenda: um só cliente Expo para app e web — D1, D5, D6, §16, A11, A12)
**Revisores:** time + professor da disciplina

> Este RFC propõe a arquitetura do módulo Trocas e registra as decisões que a sustentam. O que
> aqui for aprovado vira compromisso; o que for rejeitado fica registrado com o motivo, para que
> a discussão não volte do zero em janeiro.

---

## Índice

1. [Contexto](#1-contexto)
2. [Objetivos e não-objetivos](#2-objetivos-e-não-objetivos)
3. [Restrições](#3-restrições)
4. [Visão geral da arquitetura](#4-visão-geral-da-arquitetura)
5. [Decisões técnicas](#5-decisões-técnicas)
6. [Identidade e sessão](#6-identidade-e-sessão)
7. [Isolamento multi-tenant](#7-isolamento-multi-tenant)
8. [Autorização](#8-autorização)
9. [Contrato de API](#9-contrato-de-api)
10. [Persistência e migrações](#10-persistência-e-migrações)
11. [Semeadura dos mocks](#11-semeadura-dos-mocks)
12. [Privacidade na camada de saída](#12-privacidade-na-camada-de-saída)
13. [Chat interno](#13-chat-interno)
14. [Observabilidade e auditoria](#14-observabilidade-e-auditoria)
15. [Testes](#15-testes)
16. [Estrutura do repositório](#16-estrutura-do-repositório)
17. [Alternativas consideradas](#17-alternativas-consideradas)
18. [Riscos técnicos](#18-riscos-técnicos)
19. [Plano de adoção](#19-plano-de-adoção)
20. [Questões em aberto](#20-questões-em-aberto)

---

## 1. Contexto

Trocas é um **módulo embarcado** em uma plataforma de gestão condominial. Essa condição, e não a
lista de features, é o que determina a arquitetura:

1. **A identidade é herdada, não construída.** Não há tela de cadastro nem de login. A plataforma
   hospedeira entrega um usuário já validado, com condomínio, unidade e papel. No escopo
   acadêmico, a hospedeira é simulada por *mocks* versionados no repositório.
2. **O condomínio é a fronteira de dados.** Cada condomínio é um *tenant*. Um vazamento entre
   condomínios não é bug de listagem: é exposição de dado pessoal de pessoas que não têm nenhuma
   relação entre si.
3. **São duas superfícies com públicos distintos.** Morador no app mobile, síndico na web. O que
   elas compartilham é o domínio — e, desde a emenda 1.1, também o código de interface: um só
   projeto Expo gera as duas (D6). O que as diferencia é a jornada, resolvida por rotas e layout.
4. **O time é acadêmico e tem seis sprints.** Arquitetura que exige operação sofisticada é
   arquitetura que não será terminada.

---

## 2. Objetivos e não-objetivos

### Objetivos

| # | Objetivo |
| :-- | :-- |
| O1 | Um único lugar onde a regra de negócio vive, consumido por app e web |
| O2 | Isolamento entre condomínios verificável por teste automatizado, não por convenção |
| O3 | Substituir o mock de identidade por integração real sem tocar em regra de negócio |
| O4 | Qualquer integrante sobe o ambiente completo em um comando |
| O5 | Uma fatia vertical demonstrável por sprint |
| O6 | Dado pessoal de morador não vaza por resposta de API, log ou relatório |

### Não-objetivos

| # | Não-objetivo | Motivo |
| :-- | :-- | :-- |
| N1 | Autenticação, cadastro, recuperação de senha | É da plataforma hospedeira |
| N2 | Escala além de dezenas de condomínios | Fora do horizonte do projeto |
| N3 | Alta disponibilidade, multi-região, *disaster recovery* | Fora do escopo acadêmico |
| N4 | Microsserviços | Custo operacional sem benefício nesta escala |
| N5 | Tempo real por WebSocket no MVP | *Polling* atende o chat nesta escala; reavaliar no Épico E |
| N6 | Notificações externas (push/e-mail/SMS) | Fora do MVP |
| N7 | Meio de pagamento ou crédito virtual | Fora do MVP por decisão de produto |

---

## 3. Restrições

| # | Restrição | Consequência |
| :-- | :-- | :-- |
| R1 | Disciplina **multiplataforma** | Precisa existir app mobile e web, não dois sites |
| R2 | 6 sprints, time pequeno | Uma stack, uma linguagem, um *deploy* |
| R3 | Sem orçamento de infraestrutura | Tudo roda localmente; *deploy* opcional em camada gratuita |
| R4 | Identidade mockada | O seletor de usuário é superfície de risco e precisa de contenção explícita |
| R5 | Mocks já definem o formato dos dados | O modelo de domínio nasce compatível com os CSVs |

---

## 4. Visão geral da arquitetura

```
┌─────────────────────── apps/app (Expo) ────────────────────────┐
│ ┌───────────────────────────┐    ┌───────────────────────────┐ │
│ │   App — Morador           │    │   Web — Síndico / ADM     │ │
│ │   (Android · iOS)         │    │   (navegador)             │ │
│ │   T-A01…T-E01             │    │   T-F01…T-H01             │ │
│ └─────────────┬─────────────┘    └─────────────┬─────────────┘ │
│        mesmo código: componentes, tema, cliente HTTP           │
└───────────────┼────────────────────────────────┼───────────────┘
                │                                │
                │        HTTPS · JSON            │
                └──────────────┬─────────────────┘
                               │
              ┌────────────────▼────────────────────────────────┐
              │  API Trocas  (aplicação única)                  │
              │                                                 │
              │  ┌───────────────────────────────────────────┐  │
              │  │ Borda: validação de esquema + contexto de │  │
              │  │ sessão (condominio_id, usuario_id, papel) │  │
              │  └──────────────────┬────────────────────────┘  │
              │  ┌──────────────────▼────────────────────────┐  │
              │  │ Domínio: anúncios · trocas · reputação ·  │  │
              │  │ avisos · disputas · notificações          │  │
              │  │ (autorização verificada junto ao dado)    │  │
              │  └──────────────────┬────────────────────────┘  │
              │  ┌──────────────────▼────────────────────────┐  │
              │  │ Saída: DTOs por allowlist de campos       │  │
              │  └───────────────────────────────────────────┘  │
              └────────────────┬────────────────────────────────┘
                               │
              ┌────────────────▼────────────────┐
              │  PostgreSQL                     │
              │  (todo dado de negócio leva     │
              │   condominio_id)                │
              └─────────────────────────────────┘

    ┌─────────────────────────────────────────────────────────┐
    │  Porta de Identidade  (substituível por ambiente)       │
    │  dev  → MockSessionProvider   (lê os CSVs semeados)     │
    │  prod → PlatformSessionProvider  (não implementado)     │
    └─────────────────────────────────────────────────────────┘
```

**Princípio central:** os clientes **não decidem nada**. Eles exibem e coletam. Toda decisão —
quem pode ver o quê, qual transição de estado é válida, qual campo é público — acontece no
servidor. Um cliente adulterado não deve conseguir mais do que um cliente honesto.

---

## 5. Decisões técnicas

### D1 — Monorepo com quatro pacotes

**Decisão:** um repositório com `apps/api`, `apps/app` e `packages/contract`.

> **Emenda 1.1:** a versão 1.0 previa `apps/mobile` e `apps/web` separados. Passaram a ser um só
> `apps/app`, que gera o app nativo e a web a partir do mesmo código — ver D5 e D6.

**Motivo:** o contrato entre API e clientes muda toda sprint. Em repositórios separados, isso
vira coordenação de versões; em monorepo, vira um *commit*. O pacote `contract` guarda os
esquemas de validação e os tipos derivados deles — uma mudança quebradora aparece como erro de
compilação nos clientes, não como bug em produção.

### D2 — TypeScript em toda a stack

**Decisão:** TypeScript no servidor e no cliente (app e web).

**Motivo:** uma linguagem para um time de 6 sprints é o ganho mais barato disponível. Permite que
o esquema de validação da API seja o mesmo objeto que gera os tipos do cliente. Elimina a
duplicação de modelos entre plataformas — que é exatamente o erro que a disciplina de
multiplataforma existe para ensinar a evitar.

### D3 — API REST com Fastify

**Decisão:** HTTP/JSON, estilo REST, sobre Fastify.

**Motivo:** REST é suficiente para o domínio e é o que o time já entende. GraphQL adicionaria
superfície de autorização por campo e complexidade de *query* sem resolver nenhum problema que
temos. Fastify traz validação de esquema como cidadã de primeira classe na borda, que é
exatamente onde ela precisa estar.

### D4 — PostgreSQL com Prisma

**Decisão:** PostgreSQL 16, acessado por Prisma.

**Motivo:** o domínio é relacional de verdade — usuário pertence a unidade, unidade a
localização, troca a anúncio e a dois usuários. Chaves estrangeiras e restrições únicas são
metade das regras de negócio; um banco de documentos exigiria reimplementá-las em código. Prisma
dá migrações versionadas e consultas parametrizadas por construção, eliminando uma classe inteira
de vulnerabilidade de injeção.

### D5 — React Native com Expo para o app

**Decisão:** app mobile em React Native, gerenciado por Expo, com Expo Router para navegação.

**Motivo:** compartilha linguagem e tipos com API e web (D2), roda nos celulares do time sem
provisionamento de dispositivo e permite demonstração por QR code na review — o que importa mais
do que performance nativa neste projeto.

### D6 — A web sai do mesmo código do app *(emendado na 1.1)*

**Decisão:** a web é gerada pelo mesmo projeto Expo, via `react-native-web`, e publicada como SPA
estática (`expo export --platform web`). Não há um segundo projeto React + Vite.

**Motivo:** o foco do produto é o celular, e a disciplina pede **uma** base multiplataforma — não
dois sites (R1). Com dois projetos, cada componente, tema, cliente HTTP e tradução de erro seria
escrito duas vezes por um time de seis sprints (R2), e as duas cópias divergiriam. Com um só, a
web herda de graça tudo o que o app ganha, e o que difere entre as jornadas (morador em trânsito,
síndico sentado) é resolvido por layout responsivo e por rotas por papel, não por repositório.
O argumento original de D6 continua valendo: o painel é uma aplicação atrás de sessão, sem SEO nem
primeiro carregamento crítico — por isso SPA estática, sem renderização no servidor.

**Custo aceito:** a web é escrita com primitivas de React Native (`View`, `Text`), não com HTML
livre, e bibliotecas web que dependem do DOM não entram sem adaptação. Para um painel de gestão,
isso não pesa. Se um dia pesar, a separação em `apps/web` continua possível: API e `contract` não
mudam.

### D7 — Validação de esquema em toda borda

**Decisão:** Zod. Todo corpo, parâmetro de rota e *query string* é validado contra um esquema
antes de chegar ao domínio. Campo desconhecido é **rejeitado**, não ignorado.

**Motivo:** tudo que vem de fora do processo é não confiável — inclusive de um cliente que nós
mesmos escrevemos. Validar por lista do que é permitido (e não por lista do que é proibido) é a
única forma que não precisa ser revisitada a cada campo novo.

### D8 — Docker Compose apenas para dependências

**Decisão:** `docker compose` sobe PostgreSQL; a API e os clientes rodam nativamente.

**Motivo:** atende O4 sem impor *build* de contêiner a cada alteração. O time edita código e vê
o resultado; o banco é dependência, não parte do ciclo de desenvolvimento.

### D9 — Ambiente por variáveis, nunca por código

**Decisão:** toda configuração vem de variáveis de ambiente, validadas por esquema na
inicialização. `.env.example` versionado com **placeholders**; `.env` no `.gitignore`.

**Motivo:** segredo em código vaza no histórico do Git e não pode ser revogado retroativamente.
Validar a configuração na inicialização faz a aplicação **recusar-se a subir** mal configurada,
em vez de subir e falhar de forma sutil na primeira requisição.

### D10 — Publicação opcional

**Decisão:** publicar não é requisito do MVP. Se houver tempo: API + Postgres em camada gratuita,
web como estático (`expo export --platform web`) e app distribuído via Expo — os dois saídos do
mesmo `apps/app`.

**Motivo:** a demonstração acontece na review. Tempo gasto em infraestrutura é tempo não gasto em
domínio. **Se publicarmos, o modo de identidade mockada precisa estar desligado** (§6).

---

## 6. Identidade e sessão

Esta é a decisão de maior risco do projeto e por isso tem seção própria.

### 6.1 O problema

A issue A2 pede que "ao abrir o app/web, a sessão assuma um usuário já autenticado (mock)" e
permite um "seletor técnico de usuário seed". Traduzindo sem eufemismo: **estamos construindo,
deliberadamente, um mecanismo que permite a qualquer chamador assumir a identidade de qualquer
usuário.** Isso é correto para o escopo acadêmico e é catastrófico se escapar dele.

### 6.2 A porta de identidade

Uma única interface, com implementação escolhida por ambiente:

```ts
// packages/contract/src/session.ts
export interface SessionContext {
  readonly usuarioId: string;
  readonly condominioId: string;
  readonly papel: 'morador' | 'sindico';
}

export interface SessionProvider {
  resolve(req: IncomingRequest): Promise<SessionContext>; // lança se não resolver
}
```

- **`MockSessionProvider`** (desenvolvimento): lê o cabeçalho `X-Trocas-Dev-User`, confere o valor
  contra a **lista de usuários efetivamente semeados no banco** e devolve o contexto. Valor
  ausente, desconhecido ou de usuário inativo → `401`. Nunca aceita `condominio_id` ou `papel`
  vindos do cliente: os dois são lidos do banco.
- **`PlatformSessionProvider`** (produção): validaria o token emitido pela plataforma hospedeira.
  **Não implementado neste projeto** — existe como contrato para provar que a substituição não
  alcança a regra de negócio (O3).

Nenhum outro ponto do código lê o cabeçalho de identidade. Se aparecer um segundo lugar, a
contenção do parágrafo seguinte deixa de valer.

### 6.3 Contenção — falha fechada

```ts
// apps/api/src/bootstrap/auth-mode.ts
const mode = env.TROCAS_AUTH_MODE; // 'mock' | 'platform' — validado no boot

if (mode === 'mock' && env.NODE_ENV === 'production') {
  throw new Error(
    'Recusando iniciar: TROCAS_AUTH_MODE=mock em NODE_ENV=production. ' +
    'O seletor de usuário permite personificação e nunca pode rodar em produção.'
  );
}

if (mode !== 'mock' && mode !== 'platform') {
  throw new Error('Recusando iniciar: TROCAS_AUTH_MODE ausente ou inválido.');
}
```

Quatro propriedades desse trecho, todas deliberadas:

1. **Sem padrão implícito.** Variável ausente não vira "mock por conveniência" — impede o boot.
2. **Falha na inicialização, não na requisição.** O erro aparece no primeiro `npm start`, não
   silenciosamente em uma rota meses depois.
3. **A mensagem explica o risco.** Quem encontrar o erro em janeiro entende por que ele existe.
4. **É testado.** O teste que prova que a aplicação recusa `mock` + `production` é parte do DoD
   de A2.

O seletor de usuário na interface é renderizado apenas quando a API informa `authMode: 'mock'` em
`GET /health`. Ele é **ferramenta de desenvolvimento** e assim deve ser rotulado na tela, em
texto visível — não escondido atrás de um ícone discreto.

### 6.4 O que o mock não muda

O mock substitui **como** descobrimos quem é o usuário. Não substitui **nada** do que vem depois:
o `condominio_id` continua vindo do servidor, a autorização continua sendo verificada por objeto,
e os campos públicos continuam sendo filtrados. Um mock de identidade não é licença para
afrouxar o resto — é justamente por isso que o resto precisa estar de pé desde a Sprint 1.

---

## 7. Isolamento multi-tenant

### 7.1 A regra

**Toda tabela de negócio carrega `condominio_id`. Toda consulta filtra por ele. O valor vem
sempre do `SessionContext`, nunca de parâmetro, corpo ou cabeçalho enviado pelo cliente.**

```ts
// ✅ o tenant vem da sessão
const anuncios = await db.anuncio.findMany({
  where: { condominioId: session.condominioId, status: 'ativo' },
});

// ❌ nunca — o cliente escolheria o condomínio que quisesse ler
const anuncios = await db.anuncio.findMany({
  where: { condominioId: req.query.condominioId },
});
```

Para acesso por identificador, o `condominio_id` entra na **mesma consulta** que busca o objeto —
não em uma verificação posterior:

```ts
// ✅ inexistente e "de outro condomínio" são indistinguíveis para o chamador
const anuncio = await db.anuncio.findFirst({
  where: { id: params.id, condominioId: session.condominioId },
});
if (!anuncio) return reply.code(404).send({ erro: 'nao_encontrado' });

// ❌ duas etapas: a janela entre buscar e verificar é onde o bug mora
const anuncio = await db.anuncio.findUnique({ where: { id: params.id } });
if (anuncio.condominioId !== session.condominioId) return reply.code(403).send();
```

Responder `404` em vez de `403` é deliberado: `403` confirmaria ao chamador que aquele
identificador existe em algum lugar do sistema.

### 7.2 Por que redundância de `condominio_id` é correta aqui

Poderia-se chegar ao condomínio percorrendo `Anuncio → Usuario → Unidade → Localizacao →
Condominio`. Não fazemos isso por três razões: a verificação fica longe do acesso ao dado (e o que
fica longe é esquecido); toda consulta vira *join* de quatro tabelas; e um *join* esquecido falha
**aberto**, devolvendo dado de outro condomínio, em vez de falhar fechado.

### 7.3 Defesa em profundidade

| Camada | Mecanismo |
| :-- | :-- |
| Esquema | `condominio_id` `NOT NULL` em toda tabela de negócio |
| Esquema | Únicos compostos: `(condominio_id, usuario_id_externo)`, `(condominio_id, unidade_codigo)` |
| Esquema | Restrição que impede troca entre usuários de condomínios diferentes |
| Aplicação | Filtro obrigatório na consulta, a partir da sessão |
| Revisão | Rota nova sem filtro de tenant é bloqueio de *merge*, não observação |
| Teste | Suíte de *cross-tenant* obrigatória por rota (§15) |

### 7.4 A armadilha do mock

Os dois CSVs reutilizam os mesmos `usuario_id` (`usr_clara` existe nos dois condomínios). Se
`usuario_id` virar chave primária, a semeadura do segundo condomínio sobrescreve o primeiro — e
o sistema passa nos testes por não ter, de fato, dois *tenants*. **Chave primária própria;
`(condominio_id, usuario_id_externo)` como única composta.** Semear os dois condomínios desde a
Sprint 1 é o que transforma isolamento de intenção em propriedade testável.

---

## 8. Autorização

Sessão prova **quem**; nunca prova **o quê**. As duas perguntas são respondidas separadamente,
sempre no servidor, sempre junto ao acesso ao dado.

### 8.1 Três verificações, nesta ordem

1. **Tenant** — o objeto pertence ao condomínio da sessão? (§7)
2. **Papel** — este papel pode executar esta ação? (matriz da Documentação §3.2)
3. **Relação** — este usuário tem relação com **este** objeto?

A terceira é a que costuma ser esquecida e é a que mais importa:

```ts
// Ler o chat de uma troca: papel 'morador' não basta — precisa ser participante DESTA troca
const troca = await db.troca.findFirst({
  where: {
    id: params.trocaId,
    condominioId: session.condominioId,
    OR: [{ solicitanteId: session.usuarioId }, { prestadorId: session.usuarioId }],
  },
});
if (!troca) return reply.code(404).send({ erro: 'nao_encontrado' });
```

### 8.2 Regras que vivem no servidor, não na tela

Esconder um botão não é autorização. Cada uma destas é verificada na API:

| Regra | Verificação |
| :-- | :-- |
| RN07 — não solicitar do próprio anúncio | `anuncio.autorId !== session.usuarioId` |
| RN09 — chat só de participante | consulta acima |
| RN13 — só avalia troca concluída | `troca.status === 'concluida'` |
| RN14 — uma avaliação por participante | única composta `(troca_id, avaliador_id)` no banco |
| RN15 — ninguém se autoavalia | `avaliadoId !== session.usuarioId` |
| RN18 — só síndico publica aviso | `session.papel === 'sindico'` |
| Transições de estado | tabela de transições válidas; o resto é `409` |

### 8.3 Onde a verificação mora

Junto ao acesso ao dado, no serviço de domínio — não em um *middleware* de rota. *Middleware*
acerta o caso comum e erra o específico: ele sabe o papel, mas não sabe que **esta** troca tem
**este** participante. O *middleware* resolve a sessão; o domínio autoriza o objeto.

---

## 9. Contrato de API

### 9.1 Convenções

| Aspecto | Decisão |
| :-- | :-- |
| Base | `/api/v1` |
| Formato | JSON; `snake_case` no banco, `camelCase` no JSON |
| Datas | ISO 8601 em UTC |
| Erros | `{ "erro": "<codigo_estavel>", "mensagem": "<texto pt-BR>", "detalhes": [...] }` |
| Paginação | `?cursor=&limite=` (padrão 20, máximo 100) |
| Identificadores | UUID v7 — não sequenciais, não enumeráveis |
| Correlação | Cabeçalho `X-Request-Id` ecoado em toda resposta e em todo log |

**Erro nunca vaza detalhe interno.** O cliente recebe código estável e mensagem em português; o
*stack trace* vai para o log com o mesmo `X-Request-Id`, e não para a resposta.

### 9.2 Códigos de status

| Código | Quando |
| :-- | :-- |
| `200` / `201` | Sucesso |
| `400` | Falha de validação de esquema |
| `401` | Sessão ausente ou não resolvível |
| `403` | Papel insuficiente para a ação |
| `404` | Objeto inexistente **ou** fora do condomínio da sessão |
| `409` | Transição de estado inválida ou violação de restrição única |
| `422` | Entrada válida em forma, mas que viola regra de negócio |
| `429` | Limite de requisições excedido |

### 9.3 Rotas da Sprint 1

| Método | Rota | Descrição | Autorização |
| :-- | :-- | :-- | :-- |
| `GET` | `/health` | Estado da API, banco e `authMode` | Pública |
| `GET` | `/api/v1/me` | Sessão atual: usuário, condomínio, unidade, papel | Sessão |
| `PATCH` | `/api/v1/me/perfil` | Nome de exibição, bio, habilidades, `mostraUnidade` | Dono |
| `GET` | `/api/v1/moradores` | Lista de vizinhos do condomínio (campos públicos) | Sessão |
| `GET` | `/api/v1/moradores/:id` | Perfil público de um vizinho | Sessão + tenant |
| `GET` | `/api/v1/categorias` | Taxonomia de categorias e habilidades | Sessão |
| `GET` | `/api/v1/dev/usuarios-seed` | Usuários semeados para o seletor | **Só com `authMode=mock`** |

`GET /health` devolve `authMode` porque o cliente precisa saber se renderiza o seletor. Não
devolve versão de dependência, caminho de arquivo nem estado interno.

### 9.4 Exemplo — perfil público

```http
GET /api/v1/moradores/usr_joao
X-Trocas-Dev-User: usr_clara
```

```json
{
  "id": "0192f3a1-...",
  "nomeExibicao": "Seu Joao",
  "localizacao": "Torre C",
  "habilidades": [
    { "id": "hab_marcenaria", "nome": "Marcenaria", "categoria": "Reparos" },
    { "id": "hab_eletrica",   "nome": "Elétrica básica", "categoria": "Reparos" }
  ],
  "reputacao": { "media": null, "total": 0, "estado": "sem_avaliacoes" },
  "trocasConcluidas": 0
}
```

Ausentes por decisão, não por acaso: `nomeCompleto`, `email`, `unidadeCodigo`, `condominioId`,
`papel`. A localização aparece porque é referência espacial sem endereço; a unidade não aparece
porque `mostraUnidade` é `false` (RN23).

---

## 10. Persistência e migrações

| Aspecto | Decisão |
| :-- | :-- |
| Migrações | Versionadas e commitadas. `db push` é proibido fora de exploração local |
| Consultas | Sempre parametrizadas pelo ORM. SQL cru só com valores parametrizados — concatenação de string em consulta é bloqueio de *merge* |
| Exclusão | Lógica (`desativado_em`) para Usuario, Anuncio e Troca — o histórico é parte do produto |
| Transações | Operações que tocam mais de um agregado (concluir troca + criar notificações) rodam em transação |
| Índices | `(condominio_id, status)` em Anuncio; `(condominio_id, usuario_id)` em Troca; `(troca_id, criada_em)` em MensagemTroca |
| Fusos | Tudo em UTC no banco; conversão para America/Sao_Paulo na exibição |

### Restrições que carregam regra de negócio

```sql
-- RN14: uma avaliação por participante por troca
UNIQUE (troca_id, avaliador_id)

-- RN15: ninguém se autoavalia
CHECK (avaliador_id <> avaliado_id)

-- RN08: solicitante e prestador são pessoas diferentes
CHECK (solicitante_id <> prestador_id)

-- §7.4: identidade externa é única dentro do condomínio, não globalmente
UNIQUE (condominio_id, usuario_id_externo)

-- nota válida
CHECK (nota BETWEEN 1 AND 5)
```

Regra no banco não é duplicação da regra na aplicação: é a rede que segura quando um caminho novo
de código esquece de verificar.

---

## 11. Semeadura dos mocks

**Decisão:** um comando idempotente (`npm run db:seed`) que lê os dois CSVs do repositório e
popula o banco.

```
1. Ler o CSV, linha a linha, discriminando por record_type
2. Validar cada linha contra o esquema do seu tipo — linha malformada aborta,
   não é ignorada em silêncio
3. Inserir na ordem: Condominio → Localizacao → Unidade → Usuario
4. Gerar id próprio (UUID v7) por registro; guardar o id do CSV
   como `usuario_id_externo` / `unidade_id_externo`
5. Semear a taxonomia de categorias e habilidades
6. Reexecutar não duplica: upsert pela única composta
```

Pontos de atenção:

- **Os CSVs são tratados como entrada não confiável**, ainda que versionados por nós. Validados
  por esquema como qualquer outra entrada — a disciplina é a mesma, e o custo de mantê-la aqui é
  zero.
- **Os dois condomínios são semeados sempre.** Não é opcional: é o que dá à suíte de
  *cross-tenant* um segundo *tenant* real para tentar atravessar.
- **O caminho do CSV não é montado por concatenação com entrada externa.** Junção de caminho com
  verificação de contenção no diretório de dados.
- O comando roda apenas quando `TROCAS_AUTH_MODE=mock`. Não há caminho em que ele grave em um
  banco de produção.

---

## 12. Privacidade na camada de saída

**Decisão:** nenhuma entidade do banco é serializada diretamente para a resposta. Toda resposta
passa por uma função de mapeamento que **lista os campos permitidos**.

```ts
// ✅ o que não está listado não sai — inclusive campo adicionado amanhã
export function perfilPublico(u: Usuario & { habilidades: Habilidade[] }) {
  return {
    id: u.id,
    nomeExibicao: u.nomeExibicao,
    localizacao: u.localizacao?.nome ?? null,
    unidade: u.perfil.mostraUnidade ? u.unidade.codigo : null, // RN23
    habilidades: u.habilidades.map((h) => ({ id: h.id, nome: h.nome, categoria: h.categoria.nome })),
    reputacao: calcularReputacao(u),
  };
}

// ❌ nunca — um campo novo no schema vira vazamento sem ninguém perceber
return { ...usuario, senha: undefined };
```

A diferença entre as duas formas é o que acontece no futuro. A primeira é segura por
construção: adicionar `cpf` ao modelo não o publica. A segunda é segura só enquanto alguém
lembrar de atualizá-la — e esse alguém vai esquecer.

A mesma disciplina vale para os relatórios do síndico (RN21): agregados saem, conteúdo de chat e
texto de avaliação individual não.

---

## 13. Chat interno

| Aspecto | Decisão | Motivo |
| :-- | :-- | :-- |
| Transporte | HTTP com *polling* (5 s na conversa aberta) no MVP | Dezenas de usuários por condomínio; WebSocket é complexidade sem retorno aqui (N5) |
| Escopo | Mensagem pertence a uma troca; sem conversa avulsa | O chat existe para negociar a troca, não para ser um mensageiro |
| Acesso | Só os dois participantes (RN09) | Verificado por consulta, não por *middleware* |
| Acesso do síndico | Somente com disputa aberta, e registrado em auditoria | E06 vs. necessidade de mediação (F14) |
| Conteúdo | Texto puro. Sem HTML, sem anexo, sem link auto-renderizado no MVP | Elimina XSS e *upload* como superfície de ataque |
| Exibição | Escapado no destino: texto em React, nunca `dangerouslySetInnerHTML` | Codificar no ponto de uso, na linguagem daquele ponto |
| Limite | Tamanho máximo por mensagem e limite de requisições por usuário | Contém abuso e *flood* |
| Retenção | Mantido enquanto a troca existir; anonimizado ao desligar o usuário | Mediação precisa do histórico |

---

## 14. Observabilidade e auditoria

### Log de aplicação

Estruturado em JSON, com `requestId`, `usuarioId`, `condominioId`, rota, status e duração.

**Nunca entram no log:** conteúdo de mensagem de chat, texto de avaliação, e-mail de morador,
valor de cabeçalho de identidade, corpo completo de requisição. Registra-se o **evento**, não o
dado que o evento carrega: `avaliacao_criada { trocaId, avaliadorId, nota }` — não o comentário.

### Auditoria de negócio

Tabela `RegistroAuditoria`, escrita em toda ação de síndico sobre dado de terceiro: abrir janela
de bloqueio, publicar aviso, acessar chat por disputa, registrar desfecho. Guarda `ator_id`,
`acao`, `objeto_tipo`, `objeto_id`, `condominio_id` e horário — não guarda o conteúdo acessado.

Essa tabela é o que permite responder "quem viu a conversa da Clara com o Seu João, e por quê" —
que é a única resposta aceitável quando alguém perguntar.

---

## 15. Testes

| Nível | Alvo | Ferramenta |
| :-- | :-- | :-- |
| Unidade | Regras de negócio puras: reputação, transições, mascaramento | Vitest |
| Integração | Rotas contra banco real em contêiner | Vitest + Testcontainers |
| **Isolamento** | **Cross-tenant por rota** | Vitest — **obrigatório no DoD** |
| Contrato | Resposta bate com o esquema do pacote `contract` | Zod na asserção |
| Interface | Fluxos críticos: perfil, mural, ciclo da troca | Jest + Testing Library (app e web, mesmo código) |

### A suíte que não é negociável

```ts
describe('isolamento entre condomínios', () => {
  it.each(ROTAS_COM_ID)('%s nega acesso a objeto de outro condomínio', async (rota) => {
    const alvo = await criarObjetoEm(CONDOMINIO_JARDINS);
    const resposta = await chamar(rota, { como: 'usr_clara@horizonte', id: alvo.id });
    expect(resposta.status).toBe(404); // 404, não 403 — não confirmamos existência
  });

  it.each(ROTAS_DE_LISTAGEM)('%s não devolve item de outro condomínio', async (rota) => {
    const itens = await chamar(rota, { como: 'usr_clara@horizonte' });
    expect(itens.every((i) => i.condominioId === HORIZONTE)).toBe(true);
  });
});
```

`ROTAS_COM_ID` e `ROTAS_DE_LISTAGEM` são derivadas da tabela de rotas registradas, não escritas à
mão. Assim, **uma rota nova entra na suíte automaticamente** — e falha até alguém filtrar por
tenant. É a diferença entre um teste que verifica o que lembramos e um teste que verifica o que
existe.

### Também obrigatórios

- A API recusa iniciar com `TROCAS_AUTH_MODE=mock` e `NODE_ENV=production` (§6.3);
- Requisição sem cabeçalho de identidade recebe `401` em toda rota de sessão;
- Perfil público não contém `email`, `nomeCompleto` nem `condominioId`;
- Avaliação de troca não concluída, dupla ou de si mesmo é recusada.

---

## 16. Estrutura do repositório

```
Trocas/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── bootstrap/        # validação de env, guarda de authMode
│   │   │   ├── sessao/           # SessionProvider: mock e contrato de plataforma
│   │   │   ├── dominio/          # regras por agregado — autorização mora aqui
│   │   │   ├── rotas/            # borda HTTP: esquema + delegação
│   │   │   ├── saida/            # DTOs por allowlist
│   │   │   └── infra/            # banco, log, auditoria
│   │   ├── prisma/               # schema + migrações + seed
│   │   └── testes/
│   └── app/                      # Expo (React Native + web) — morador e síndico
│       └── src/
│           ├── app/              # rotas (Expo Router) — só reexportam telas
│           ├── features/         # uma pasta por funcionalidade: telas, componentes, hooks
│           ├── components/       # UI compartilhada: primitivas e layout responsivo
│           ├── api/              # cliente HTTP que valida toda resposta pelo contract
│           └── theme/            # tokens de design, tema claro/escuro, breakpoints
├── packages/
│   └── contract/                 # esquemas Zod + tipos compartilhados
├── dados/
│   ├── mock-condominio-predios-torres-60unidades.csv
│   └── mock-condominio-residencial-ruas-60unidades.csv
├── docs/
│   ├── one-pager.md
│   ├── documentacao.md
│   └── rfc-001-arquitetura.md
├── .github/workflows/ci.yml
├── docker-compose.yml
├── .env.example
└── README.md
```

Os CSVs saem da raiz e vão para `dados/` — o caminho é resolvido por junção com verificação de
contenção nesse diretório.

---

## 17. Alternativas consideradas

| # | Alternativa | Por que não |
| :-- | :-- | :-- |
| **A1** | Flutter + Dart para o app | Técnica excelente, mas exigiria modelar e validar o domínio duas vezes (Dart e TypeScript). Contradiz O1 e custa uma linguagem a mais num time de 6 sprints. **Reconsiderar se o time já dominar Dart.** |
| **A2** | Web responsiva única, sem app | Mais barato, mas a disciplina é *multiplataforma* (R1) e as duas jornadas são genuinamente diferentes: morador em trânsito, síndico sentado |
| **A3** | Backend em .NET ou Spring | Maduros e adequados, mas quebram o tipo compartilhado entre API e clientes — o maior ganho de produtividade disponível aqui |
| **A4** | BaaS (Firebase / Supabase) | Entrega rápido e some com o backend — mas some também com o exercício de modelagem e de autorização, que é metade do aprendizado. Regra de isolamento vira política declarativa difícil de testar |
| **A5** | Banco de documentos (MongoDB) | O domínio é relacional; restrições de integridade viram código de aplicação e o banco deixa de ser rede de proteção |
| **A6** | Microsserviços por épico | Custo operacional desproporcional; transações entre agregados virariam coordenação distribuída |
| **A7** | Banco por condomínio | Isolamento mais forte, mas migração e semeadura multiplicadas por *tenant*. Coluna + teste automatizado dá garantia suficiente nesta escala |
| **A8** | GraphQL | Autorização por campo é superfície nova sem problema correspondente |
| **A9** | Sem mock — login próprio | Contradiz a premissa do produto (é módulo) e gastaria uma sprint inteira em algo fora de escopo |
| **A10** | Mock sem seletor, usuário fixo por build | Mais seguro, mas inviabiliza demonstrar a interação entre Clara, João, Bruno e Ana na review. Escolhemos o seletor **com** a contenção de §6.3 |
| **A11** | App Expo + web separada em React + Vite (a D6 da versão 1.0) | Duas bases de interface para o mesmo domínio: componentes, tema e cliente HTTP escritos duas vezes. Substituída na 1.1 — ver D6 |
| **A12** | Next.js para a web (e PWA no lugar do app) | Next é *web-first*: o celular viraria um site instalado, contrariando R1 e o foco mobile. Renderização no servidor não resolve nenhum problema de um painel atrás de sessão, e adicionaria um servidor Node a publicar e proteger |

---

## 18. Riscos técnicos

| # | Risco | Prob. | Impacto | Mitigação |
| :-- | :-- | :--: | :--: | :-- |
| **RT1** | Mock de identidade ativo fora de desenvolvimento | Baixa | **Crítico** | Guarda de boot que falha fechada (§6.3) + teste no DoD |
| **RT2** | Rota nova sem filtro de tenant | **Média** | **Crítico** | Suíte derivada da tabela de rotas (§15) + item de revisão de PR |
| **RT3** | `usuario_id` repetido entre CSVs quebra a semeadura | **Alta** | Alto | Chave própria + única composta (§7.4) — decidido antes de A2 começar |
| **RT4** | Dado pessoal vazando por serialização automática | Média | Alto | DTOs por allowlist (§12) + teste de ausência de campo |
| **RT5** | Regra de negócio replicada no cliente e divergindo | Média | Médio | Cliente não decide; toda transição é recusada ou aceita pela API |
| **RT6** | Curva de React Native / Expo | Média | Médio | A1 sobe o app vazio na primeira semana — o risco aparece cedo |
| **RT7** | Ambiente que só funciona na máquina de um integrante | Média | Médio | O DoD de A1 exige que **outro** integrante suba do zero pelo README |
| **RT8** | Chat por *polling* pesando no fim do projeto | Baixa | Baixo | Reavaliar no Épico E; a troca para WebSocket não muda o modelo de dados |
| **RT9** | Contrato entre API e clientes derivando | Média | Médio | Pacote `contract` como fonte única; quebra vira erro de compilação |
| **RT10** | Escopo dos épicos F–H não caber em 2 sprints | Média | Médio | Corte de H para trás, conforme Documentação §7 |

---

## 19. Plano de adoção

| Sprint | Entrega arquitetural |
| :--: | :-- |
| **1** | Monorepo, CI, Docker Compose, Prisma com entidades de A, porta de sessão + guarda de boot, semeadura dos **dois** condomínios, suíte de *cross-tenant*, primeiros DTOs públicos |
| **2** | Paginação, busca e filtro; índices; primeiro teste de carga leve |
| **3** | Transações entre agregados; *polling* do chat; limite de requisições |
| **4** | Reputação calculada; restrições de avaliação no banco |
| **5** | Notificações; consultas agregadas do painel do síndico |
| **6** | Auditoria completa; relatórios; endurecimento e publicação opcional |

A arquitetura **não** é construída inteira na Sprint 1. O que é construído na Sprint 1 é o que
não dá para acrescentar depois sem reescrever: o modelo de identidade, a fronteira de tenant e a
disciplina de saída de dados. Isso é deliberado — fortificar antes, não remendar depois.

---

## 20. Questões em aberto

| # | Questão | Proposta | Prazo |
| :-- | :-- | :-- | :-- |
| **Q1** | React Native ou Flutter? E a web? | ✅ **Decidido (1.1):** React Native + Expo, e a web sai do mesmo projeto via `react-native-web` (D5, D6) | ~~Fim da Sprint 1~~ |
| **Q2** | Unidade visível ou mascarada por padrão? | **Mascarada**, opt-in reversível (RN23) | Antes de A3 |
| **Q3** | Habilidades: texto livre ou taxonomia? | Taxonomia fechada + campo livre complementar | Antes de B1 |
| **Q4** | Quantos condomínios semear? | **Dois** — é o que torna o isolamento testável | Antes de A2 |
| **Q5** | Um morador pode ter dois papéis (síndico que também troca)? | Sim — papel é atributo, não exclusão | Antes de A2 |
| **Q6** | Anúncio expira sozinho? | Não no MVP; encerramento é manual (RN06) | Antes de B2 |
| **Q7** | Vamos publicar? | Opcional, só depois do Épico D | Sprint 5 |
| **Q8** | Quem é o responsável técnico por revisar isolamento nos PRs? | Definir no planejamento da Sprint 1 | Sprint 1 |

---

## Apêndice — Checklist de revisão de PR

Toda rota nova só passa se:

- [ ] Entrada validada por esquema, rejeitando campo desconhecido
- [ ] `condominio_id` vem da sessão, nunca do cliente
- [ ] Filtro de tenant está **na consulta**, não em verificação posterior
- [ ] Papel verificado quando a ação exige papel
- [ ] Relação com o objeto verificada quando a ação exige participação
- [ ] Resposta construída por DTO de allowlist
- [ ] Objeto fora do tenant devolve `404`, não `403`
- [ ] Erro não devolve *stack trace* nem detalhe interno
- [ ] Nada sensível no log — evento sim, conteúdo não
- [ ] Teste de *cross-tenant* cobre a rota
- [ ] Nenhum segredo adicionado ao repositório
- [ ] Dependência nova: versão fixada e *lockfile* atualizado

---

**Documentos relacionados:** `Trocas — One Pager` · `Trocas — Documentação` ·
repositório `jeffpcr-org/Trocas`
