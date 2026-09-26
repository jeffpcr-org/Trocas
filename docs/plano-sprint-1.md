# Trocas — Análise das tasks A1/A2/A3 e plano de início

**Data:** 18/09/2026 · **Board:** [jeffpcr-org/projects/3](https://github.com/orgs/jeffpcr-org/projects/3/views/1)

> **Atualização — 25/09/2026.** A stack do cliente foi decidida (RFC emenda 1.1, D5–D6): **um só
> app Expo** (`apps/app`) gera o app do morador e a web do síndico a partir do mesmo código, com foco
> no celular. Por isso `A1.2` e `A1.3` viraram uma tarefa só (issues
> [#5](https://github.com/jeffpcr-org/Trocas/issues/5) e
> [#6](https://github.com/jeffpcr-org/Trocas/issues/6)), e as linhas "Mobile" e "Web" do cronograma
> passam a ser o mesmo trabalho — conferido no celular e no navegador. A análise abaixo mantém o texto
> original onde ele registra o raciocínio da época.

---

## Parte 1 — As três tasks fazem sentido como início?

**Veredito: sim, e a escolha é melhor do que parece à primeira vista.** Há três acertos
estruturais e cinco lacunas que valem corrigir antes do planejamento.

### 1.1 Os acertos

**A sequência é uma dependência real, não uma organização arbitrária.**
A1 cria o ambiente → A2 popula a identidade dentro dele → A3 usa essa identidade para produzir a
primeira tela. Não há como inverter, e não há trabalho inventado no meio. É o formato clássico de
*walking skeleton*: atravessar a stack inteira com o mínimo de funcionalidade, para descobrir os
problemas de integração na semana 1 e não na semana 10.

**Cortar login do escopo é a melhor decisão do projeto, e ela está em A2.**
Cadastro, login, recuperação de senha e verificação de identidade consumiriam facilmente uma
sprint inteira — e não são o problema que o Trocas resolve. A premissa "módulo dentro da
plataforma" transforma isso em não-escopo legítimo, com justificativa de produto. A2 ainda
acerta em nomear o seletor de usuário como *ferramenta de desenvolvimento*, não tela de produto.

**A3 é uma fatia vertical de verdade.**
Não é "criar a tabela de perfil" nem "fazer a tela de perfil": é o perfil funcionando do banco
até o app e a web. Termina a sprint com algo que o PO consegue **ver**, e prova que os três
pedaços de A1 realmente conversam. Para uma Sprint 1, é a escolha certa de primeira fatia — é
barata, é visível e não depende de nenhuma regra de negócio complexa.

### 1.2 As lacunas

#### 🔴 L1 — A1 é grande demais para um cartão só

A1 embala três stacks (API+BD, app, web) mais documentação num único item. Três problemas:
não dá para paralelizar entre integrantes, não dá para estimar, e fica "em andamento" a sprint
inteira sem ninguém saber quanto falta.

**Sugestão:** quebrar em sub-tarefas dentro da issue (checklist) ou em issues filhas:

- `A1.1` — API + PostgreSQL + Prisma + `/health` + `docker-compose`
- `A1.2` — App Expo subindo no celular **e** no navegador, com tela simples e chamada ao `/health`
  *(originalmente `A1.2` mobile e `A1.3` web, separados; unificados na atualização de 25/09)*
- `A1.4` — README de execução, validado por **outro** integrante do zero

Assim duas frentes (API e app) trabalham em paralelo no dia 1, e `A1.4` vira o critério objetivo de
"o scaffold acabou".

#### 🔴 L2 — Falta o cartão de CI e qualidade

Nada na sprint cria *lint*, formatação, testes e proteção da `main`. Se isso não entra na Sprint 1,
não entra nunca — e na Sprint 4 o time vai estar depurando *merge* quebrado em vez de escrever
funcionalidade.

**Sugestão:** criar `A4 — Qualidade e CI`, na mesma sprint.

#### 🔴 L3 — Ninguém vai semear o segundo condomínio, e isso esconde um bug crítico

A2 diz "utilizar o mock disponível no repositório". Existem **dois** mocks: o vertical (torres) e
o horizontal (ruas). O caminho de menor esforço é semear só um — e aí o sistema nunca terá dois
*tenants*, o isolamento entre condomínios nunca será exercitado, e o time vai descobrir na Sprint
5 que metade das consultas não filtra por condomínio.

Pior: **os dois CSVs reutilizam os mesmos `usuario_id`** (`usr_clara`, `usr_joao`, `usr_bruno` e
`usr_ana` existem nos dois). Se alguém usar `usuario_id` como chave primária — que é o reflexo
natural — a semeadura do segundo condomínio sobrescreve o primeiro silenciosamente.

**Sugestão:** tornar explícito em A2: *"os dois condomínios são semeados; `usuario_id` do mock é
único apenas dentro do condomínio"*. E criar `A5 — Isolamento multi-tenant verificado`, com um
teste automatizado que prova que Clara do Horizonte não lê dado do Jardins.

Essa é a lacuna mais cara de deixar passar: é a única que, se descoberta tarde, obriga a revisitar
todas as rotas já escritas.

#### 🟡 L4 — A3 tem dois critérios ambíguos

- *"Apto pode ser mascarado ou opcional"* — "ou" não é critério de aceite. E não é preferência de
  UI: é requisito de privacidade (E06). **Proposta: mascarado por padrão, o morador escolhe
  revelar, e a escolha é reversível.**
- *"habilidades editáveis"* — texto livre ou lista de categorias? A resposta determina se F03
  (filtrar por categoria) funciona na Sprint 2. **Proposta: taxonomia fechada + campo livre
  complementar.** Decidir agora custa 10 minutos; decidir na Sprint 2 custa uma migração.

Falta também o **estado vazio da reputação**: o texto do cartão diz "vazia ou 'sem avaliações'" —
escolher um e padronizar.

#### 🟡 L5 — Falta meta de sprint e catálogo de telas

As issues citam `T-A02` e `T-A03` mas nenhum cartão cria o catálogo de telas. E a sprint não tem
uma frase de meta — o que dificulta decidir o que cortar quando a semana apertar.

**Meta sugerida para a Sprint 1:**
> *"Ao fim da sprint, conseguimos abrir o app como a Clara, ver o perfil público do Seu João com
> as habilidades dele, e abrir a web como a Ana — com dois condomínios no banco e nenhum
> enxergando o outro."*

### 1.3 Resumo

| Task | Faz sentido? | Ação recomendada |
| :-- | :-- | :-- |
| **A1** | ✅ Necessária | Quebrar em 4 sub-tarefas para paralelizar |
| **A2** | ✅ Decisão excelente | Explicitar: semear **os dois** condomínios; `usuario_id` não é chave primária |
| **A3** | ✅ Primeira fatia correta | Fechar as duas ambiguidades antes de começar |
| **A4** | ➕ Sugerida | CI, *lint*, `main` protegida |
| **A5** | ➕ Sugerida | Teste automatizado de isolamento entre condomínios |

---

## Parte 2 — Plano de início

### Fase 0 — Antes de escrever código (½ dia, time todo)

| # | Atividade | Saída |
| :-- | :-- | :-- |
| 0.1 | Ler One Pager, Documentação e RFC | Entendimento comum do produto |
| 0.2 | Decidir Q1–Q5 do RFC §20 (stack, unidade mascarada, habilidades, 2 condomínios, papel duplo) | Decisões registradas no RFC, status → Aceito · *Q1 (stack) decidida em 25/09: Expo para app e web* |
| 0.3 | Definir papéis: quem cuida da API, do app (celular + web, mesmo código), e quem revisa isolamento nos PRs | Nomes na descrição da sprint |
| 0.4 | Declarar a meta da sprint | Frase única, visível no board |
| 0.5 | Acertar convenções: branch, commit, PR, rótulos | Registrado na Documentação §14.4 |

> **0.2 é bloqueante.** Começar a codificar antes de decidir a stack e o modelo de identidade
> gera retrabalho garantido.

### Fase 1 — Semana 1

| Dia | Foco | Quem | Resultado |
| :--: | :-- | :-- | :-- |
| 1 | `A1.1` API + Postgres + `/health` + compose | API | `curl /health` responde |
| 1 | `A4` CI, *lint*, `main` protegida | Qualquer um | 1º PR verde |
| 2 | `A1.2` app Expo sobe e chama `/health` | App | Tela "API online" no celular **e** no navegador ✅ |
| 3 | `A1.1` esquema Prisma: Condomínio, Localização, Unidade, Usuário | API | Migração commitada |
| 3 | `A1.4` README validado por outro integrante | Todos | Ninguém travou subindo |
| 4 | `A2` importador de CSV + semeadura dos **dois** condomínios | API | 2 condomínios, 120 usuários no banco |
| 5 | `A2` porta de sessão + guarda de `authMode` + `GET /me` | API | `X-Trocas-Dev-User: usr_clara` → dados da Clara |
| 5 | `A2` seletor de usuário-semente no app (vale para celular e web) | App | Troca de persona funcionando |

**Checkpoint sexta-feira:** consigo abrir o app como Clara e como Seu João, e a web como Ana. Se
isso não estiver de pé, a semana 2 começa em dívida — replanejar antes, não depois.

### Fase 2 — Semana 2

| Dia | Foco | Quem | Resultado |
| :--: | :-- | :-- | :-- |
| 6 | `A5` suíte de *cross-tenant* derivada da tabela de rotas | API | Teste vermelho em rota sem filtro |
| 6 | `A3` perfil + habilidades no esquema; taxonomia semeada | API | Migração commitada |
| 7 | `A3` `GET /moradores/:id` com DTO público | API | `email` e `nomeCompleto` ausentes da resposta |
| 7 | `A3` `PATCH /me/perfil` | API | Clara edita nome de exibição e habilidades |
| 8 | `A3` T-A02 *Meu perfil* | App | Edição funcionando |
| 9 | `A3` T-A03 *Perfil público* | App | Clara vê o perfil do Seu João, no celular e na web |
| 9 | Estado vazio de reputação | App | "Sem avaliações" padronizado |
| 10 | Verificação de DoD, ajustes, roteiro da demo | Todos | Sprint fechada |

### Fase 3 — Review

**Roteiro de demonstração (5 min):**

1. `npm run db:up` + `npm run dev` + `npm run dev -w @trocas/app` — ambiente sobe do zero
   (passo a passo no README)
2. App no celular (Expo Go) como **Clara** → meu perfil → adiciona "Idiomas: inglês" → salva
3. App como **Seu João** → perfil público da Clara → habilidade aparece, e-mail não aparece
4. O mesmo app no navegador como **Ana** → mesma visão pelo painel, papel síndico reconhecido,
   layout ocupando a tela larga
5. Seletor → **Clara do Jardins do Sol** → o mural não mostra ninguém do Horizonte
6. Terminal → suíte de isolamento passando

O item 5 é o que separa uma demo bonita de uma arquitetura correta.

---

## Parte 3 — O que fazer no board hoje

| # | Ação | Onde |
| :-- | :-- | :-- |
| 1 | Adicionar a meta da sprint na descrição da view | Projects #3 |
| 2 | Quebrar A1 em checklist de 4 itens (A1.1–A1.4) | [Issue #1](https://github.com/jeffpcr-org/Trocas/issues/1) |
| 3 | Acrescentar em A2: *"semear os dois condomínios; `usuario_id` é único apenas dentro do condomínio"* | [Issue #2](https://github.com/jeffpcr-org/Trocas/issues/2) |
| 4 | Fechar em A3: unidade **mascarada por padrão**; habilidades por **taxonomia + campo livre**; estado vazio = *"Sem avaliações"* | [Issue #3](https://github.com/jeffpcr-org/Trocas/issues/3) |
| 5 | Criar `A4 - Qualidade e CI` com `sprint-1`, `epic-a` | Issues |
| 6 | Criar `A5 - Isolamento multi-tenant verificado` com `sprint-1`, `epic-a` | Issues |
| 7 | Criar milestone `Sprint 1` com data de término e vincular as 5 issues | Milestones |
| 8 | Colar os textos de DoR e DoD na descrição do board | Projects #3 |
| 9 | Mover os CSVs para `dados/` e commitar os três documentos em `docs/` | Repositório |

---

## Anexo — Observações sobre o repositório

**O acesso está funcionando.** Verificado hoje: permissão de leitura **e escrita** concedida ao
usuário `ueivizi` no repositório privado `jeffpcr-org/Trocas`. O `git ls-remote` responde
normalmente, então o problema de clone anterior não é de permissão — provavelmente foi tentativa
antes de aceitar o convite, ou `git clone` sem credencial configurada.

```bash
gh repo clone jeffpcr-org/Trocas
```

**Board do Projects:** a leitura por linha de comando exige um escopo adicional no token. Para
habilitar:

```bash
gh auth refresh -s read:project,project
```

**Estado atual do repositório** (branch `main`, 3 arquivos):

- `Proposta-Desenvolvimento.md` — mesmo conteúdo da aba `Proposta Projeto.md` do Google Doc
- `mock-condominio-predios-torres-60unidades.csv` — Condomínio Vertical Horizonte, SP, 3 torres, 60 unidades, 60 usuários
- `mock-condominio-residencial-ruas-60unidades.csv` — Residencial Jardins do Sol, Campinas, 2 ruas, 60 unidades, 60 usuários

**Rótulos já criados:** `sprint-1`…`sprint-6`, `epic-a`…`epic-h`, `app`, `web` — a estrutura de
8 épicos e 6 sprints proposta na Documentação §7 encaixa exatamente neles.

**Sem milestones criadas** até o momento.
