# Trocas — Documentação

**PO:** Jefferson de Padua Coelho Ribeiro
**Disciplina:** Laboratório de Desenvolvimento Multiplataforma
**Repositório:** `jeffpcr-org/Trocas` · **Board:** Projects #3
**Versão:** 1.0 — 18/09/2026

> Documento vivo. É a fonte de verdade de **escopo, requisitos, backlog e modelo de domínio**.
> Decisões de *arquitetura* vivem no RFC; a síntese executiva vive no One Pager.

---

## Índice

1. [Visão do produto](#1-visão-do-produto)
2. [Glossário](#2-glossário)
3. [Personas e papéis](#3-personas-e-papéis)
4. [Requisitos funcionais](#4-requisitos-funcionais)
5. [Requisitos não funcionais](#5-requisitos-não-funcionais)
6. [Regras de negócio](#6-regras-de-negócio)
7. [Épicos e roadmap](#7-épicos-e-roadmap)
8. [Backlog de produto](#8-backlog-de-produto)
9. [Mapa de telas](#9-mapa-de-telas)
10. [Modelo de domínio](#10-modelo-de-domínio)
11. [Máquinas de estado](#11-máquinas-de-estado)
12. [Dados de semente (mocks)](#12-dados-de-semente-mocks)
13. [Privacidade e LGPD](#13-privacidade-e-lgpd)
14. [Processo de trabalho](#14-processo-de-trabalho)
15. [Rastreabilidade](#15-rastreabilidade)

---

## 1. Visão do produto

Trocas é um **módulo de economia colaborativa entre vizinhos**, embarcado em uma plataforma de
gestão condominial. Moradores oferecem e solicitam serviços e habilidades entre si; a
contrapartida é **reputação**, não dinheiro. O síndico ganha visibilidade, canal de comunicação
e instrumentos de mediação.

**Premissa estruturante:** o usuário já existe, já foi validado e já está vinculado a um
condomínio e a uma unidade. Trocas **não implementa cadastro, login ou verificação de
identidade** — recebe a identidade pronta da plataforma hospedeira.

### Problemas atacados

| ID | Problema |
| :-- | :-- |
| P01 | Isolamento social entre moradores |
| P02 | Desperdício de talentos locais |
| P03 | Dependência de serviços externos caros |
| P04 | Falta de confiança entre vizinhos |
| P05 | Dificuldade de organização do síndico |
| P06 | Baixa adesão a ações comunitárias |

### Expectativas de resultado

| ID | Expectativa |
| :-- | :-- |
| E01 | Comunidade ativa — conexões reais entre vizinhos |
| E02 | Moeda social sem dinheiro — reputação e avaliações no lugar de pagamento |
| E03 | Economia para o morador — menos gasto com terceirizados |
| E04 | Confiança mensurável — reputação, avaliação pós-serviço e histórico |
| E05 | Gestão para o síndico — ranking, avisos, log e mediação |
| E06 | Segurança e privacidade — comunicação interna sem expor contatos pessoais |

---

## 2. Glossário

| Termo | Definição |
| :-- | :-- |
| **Condomínio** | Unidade de isolamento de dados (*tenant*). Todo dado do sistema pertence a exatamente um condomínio. |
| **Localização** | Subdivisão do condomínio: **torre** (vertical) ou **rua** (horizontal). |
| **Unidade** | Apartamento ou casa. Tem código (`A-201`, `AC-14`), número e complemento. |
| **Morador** | Usuário vinculado a uma unidade. Publica, solicita, negocia e avalia. |
| **Síndico** | Usuário com poderes de gestão **dentro do seu condomínio**. Não é administrador global. |
| **Anúncio** | Publicação no mural. Tipo **oferta** ("sei fazer") ou **pedido** ("preciso de"). |
| **Troca** | Instância concreta de serviço acordada entre dois moradores, com ciclo de vida próprio. |
| **Reputação** | Média e volume das avaliações recebidas por um morador. Não é transferível nem gastável. |
| **Avaliação** | Nota (1–5) e comentário dados por um participante ao outro após troca concluída. |
| **Disputa** | Registro formal de conflito sobre uma troca, mediado pelo síndico. |
| **Janela de bloqueio** | Período em que o síndico suspende novas trocas (obra, evento, reforma). |
| **Usuário-semente** (*seed*) | Usuário pré-provisionado a partir dos mocks, simulando a plataforma hospedeira. |
| **Unidade mascarada** | Exibição parcial ou oculta da unidade no perfil público (ex.: "Torre A"). |

---

## 3. Personas e papéis

### 3.1 Personas

| Persona | Semente | Papel | Contexto | Dor principal | Sucesso para ela |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **Clara Mendes** | `usr_clara` | Morador | Recém-chegada, trabalha em casa | Não conhece ninguém (P01) | Fez a 1ª troca e ganhou um contato |
| **Seu João Ferreira** | `usr_joao` | Morador | Aposentado, marceneiro, 20 anos de prédio | Talento ocioso (P02) | É procurado e reconhecido |
| **Bruno Almeida** | `usr_bruno` | Morador | Rotina corrida, resolve pelo celular | Gasta com serviço externo (P03) | Resolveu sem sair de casa |
| **Ana Souza** | `usr_ana` | Síndico | Gestora do condomínio, usa a web | Sem visibilidade (P05) | Comunidade ativa e sem conflito aberto |

### 3.2 Matriz de permissões

| Ação | Morador | Síndico | Observação |
| :-- | :---: | :---: | :-- |
| Ver mural do **seu** condomínio | ✅ | ✅ | Nunca de outro condomínio |
| Criar / editar / encerrar **o próprio** anúncio | ✅ | ✅ | Síndico como morador, se tiver unidade |
| Editar anúncio de terceiro | ❌ | ❌ | Remoção só via disputa/moderação |
| Solicitar troca | ✅ | ✅ | Não é possível solicitar do próprio anúncio |
| Ler o chat de uma troca | Só participante | Só se houver disputa | Acesso do síndico é auditado |
| Avaliar | Só participante de troca concluída | Idem | Uma avaliação por participante por troca |
| Ver perfil público de vizinho | ✅ | ✅ | Campos públicos apenas |
| Ver e-mail / telefone de vizinho | ❌ | ❌ | E06 — contato só pelo chat interno |
| Ver ranking do condomínio | Leitura resumida | ✅ completo | |
| Publicar aviso no mural de comunicados | ❌ | ✅ | |
| Abrir janela de bloqueio de trocas | ❌ | ✅ | |
| Mediar disputa | ❌ | ✅ | |
| Gerar relatório de engajamento | ❌ | ✅ | Agregado; sem expor conteúdo de chat |
| Ver log de trocas do condomínio | ❌ | ✅ | Metadados, não conteúdo |

> **Regra de ouro:** o papel diz *o que* o usuário pode fazer; o `condominio_id` da sessão diz
> *sobre o quê*. As duas verificações são independentes e ambas acontecem no servidor.

---

## 4. Requisitos funcionais

### 4.1 App — Morador

| ID | Ação | Resultado | Objeto | Épico | Sprint |
| :-- | :-- | :-- | :-- | :--: | :--: |
| **F01** | Cadastrar | minhas habilidades e necessidades | Anúncio de troca | B | 2 |
| **F02** | Buscar | serviços oferecidos por outros | Anúncios ativos | B | 2 |
| **F03** | Filtrar | por categoria e reputação | Lista de anúncios | B | 2 |
| **F04** | Solicitar | uma troca com outro morador | Serviço desejado | C | 3 |
| **F05** | Negociar | data/hora/local via chat interno | Proposta de troca | C | 3 |
| **F06** | Confirmar | a realização do serviço | Troca concluída | D | 4 |
| **F07** | Avaliar | a experiência e o prestador | Serviço concluído | D | 4 |
| **F08** | Visualizar | minha reputação e a de vizinhos | Perfil pessoal / público | A / D | 1 / 4 |
| **F09** | Receber | notificações (solicitação, mensagem, avaliação) | Inbox in-app | E | 5 |
| **F10** | Cancelar | uma troca com justificativa | Solicitação / troca | C | 3 |

### 4.2 Web — Síndico / ADM

| ID | Ação | Resultado | Objeto | Épico | Sprint |
| :-- | :-- | :-- | :-- | :--: | :--: |
| **F11** | Visualizar | ranking de moradores mais ativos | Painel administrativo | F | 5 |
| **F12** | Publicar | avisos gerais para o condomínio | Mural de comunicados | F | 5 |
| **F13** | Bloquear | temporariamente as trocas em períodos críticos | Sistema de agendamentos | G | 6 |
| **F14** | Mediar | conflitos com registro de histórico | Disputa / reclamação | G | 6 |
| **F15** | Gerar | relatórios de engajamento por unidade | Estatísticas mensais | H | 6 |
| **F16** | Visualizar | trocas ativas e finalizadas | Log de transações | F | 5 |

### 4.3 Fora do MVP

Créditos virtuais · matchmaking avançado · *badges* · moderação avançada de chat · pagamentos ·
notificações externas (push/e-mail/SMS) · app nativo para o síndico · trocas entre condomínios.

### 4.4 Fora do projeto (responsabilidade da plataforma hospedeira)

Cadastro de usuário · login e recuperação de senha · verificação de identidade · gestão do
cadastro de unidades e moradores · cobrança e faturamento.

---

## 5. Requisitos não funcionais

| ID | Categoria | Requisito | Como verificamos |
| :-- | :-- | :-- | :-- |
| **NF01** | Multiplataforma | O morador usa app mobile; o síndico usa web. O domínio, as regras **e o código de interface** são compartilhados, não duplicados: um só projeto Expo (`apps/app`) gera o app Android/iOS e a web. | Regras de negócio residem na API; o cliente não replica decisão; não existe segundo projeto de interface (RFC D6) |
| **NF02** | Isolamento | Nenhum dado de um condomínio é legível ou gravável a partir de outro, sob nenhuma rota. | Teste automatizado de *cross-tenant* por rota (obrigatório no DoD) |
| **NF03** | Autorização | Toda requisição é autorizada no servidor contra o objeto acessado, junto ao acesso ao dado. | Revisão de PR + teste por rota |
| **NF04** | Privacidade | E-mail, telefone e unidade completa nunca aparecem em resposta pública. | DTO de saída por allowlist; teste de contrato |
| **NF05** | Validação | Toda entrada externa é validada contra esquema antes de tocar a regra de negócio. | Esquema declarado por endpoint; rejeita campo desconhecido |
| **NF06** | Falha fechada | Erro, ambiguidade ou ausência de contexto de sessão resultam em negação, nunca em acesso. | Teste de ausência de sessão por rota |
| **NF07** | Auditoria | Toda ação de síndico sobre dado de terceiro é registrada com ator, objeto, ação e horário. | Tabela de auditoria; conteúdo sensível não é copiado para o log |
| **NF08** | Desempenho | Mural e perfil respondem em < 500 ms (p95) com 60 unidades e 200 anúncios. | Teste de carga leve ao fim do Sprint 2 |
| **NF09** | Disponibilidade local | Qualquer integrante sobe o ambiente completo com um comando, sem credencial de terceiro. | `README` + `docker compose up` verificados por um colega |
| **NF10** | Acessibilidade | Contraste mínimo AA, alvos de toque ≥ 44 px, navegação por teclado na web. | Checklist por tela no DoD |
| **NF11** | Internacionalização | Interface em pt-BR; textos centralizados, sem literal cravado em componente. | Arquivo de textos único do cliente (`apps/app/src/i18n`) |
| **NF12** | Observabilidade | Log estruturado com id de correlação por requisição; erro não vaza *stack trace* ao cliente. | Revisão de PR |
| **NF13** | Portabilidade da identidade | A origem da identidade é um ponto de troca único; substituir mock por integração real não altera regra de negócio. | Uma única implementação de porta de sessão por ambiente |
| **NF14** | Qualidade | *Build*, *lint* e testes rodam em CI a cada PR; `main` sempre verde. | GitHub Actions obrigatório para *merge* |
| **NF15** | Reprodutibilidade | Dependências com versão fixada e *lockfile* versionado. | Revisão de PR |
| **NF16** | Responsividade | Toda tela funciona do celular em retrato (≥ 360 px) ao navegador de desktop, sem rolagem horizontal. Projeto *mobile first*: a tela nasce para o celular e ganha colunas em telas largas. | Conferência em larguras compacta (< 600 px) e expandida (≥ 1024 px) no DoD |

> **NF10 — checklist por tela** em [`acessibilidade.md`](acessibilidade.md): contraste AA verificado por
> teste automático nos dois temas, alvos de 44 px nos componentes, anel de foco do teclado na web.

> **NF08 — resultado medido.** Teste de carga leve versionado em
> `apps/api/tests/integration/performance-nf08.test.ts` (`npm run test:perf`): 60 unidades, 200
> anúncios ativos, 300 requisições HTTP por rota, 10 simultâneas, após aquecimento. Medição no CI
> em 25/11/2026: `GET /api/v1/listings` p95 **69 ms** (p50 45 ms); `GET /api/v1/residents/:id` p95
> **54 ms** (p50 35 ms) — bem abaixo do limite de 500 ms. O teste roda em todo PR e falha se o p95
> passar de 500 ms.

---

## 6. Regras de negócio

### Identidade e vínculo

- **RN01** — Todo usuário pertence a exatamente **um** condomínio e a **uma** unidade.
- **RN02** — O papel é **morador** ou **síndico**. O síndico atua apenas no próprio condomínio.
- **RN03** — Usuário inativo (`usuario_ativo = false`) não publica, não solicita e não avalia; seu histórico permanece visível como registro.

### Anúncios

- **RN04** — Anúncio pertence a um autor e a um condomínio e só é visível dentro dele.
- **RN05** — Anúncio tem tipo **oferta** ou **pedido**, e exatamente uma categoria.
- **RN06** — Anúncio encerrado deixa de aceitar novas solicitações; as trocas já abertas seguem seu curso.
- **RN07** — Um morador não solicita troca a partir do próprio anúncio.

### Trocas

- **RN08** — Uma troca tem exatamente dois participantes: **solicitante** e **prestador**.
- **RN09** — Só participantes leem e escrevem no chat da troca. O síndico só acessa mediante disputa aberta, e o acesso é auditado.
- **RN10** — Cancelamento exige justificativa e é permitido até a confirmação de realização.
- **RN11** — A conclusão exige **confirmação dos dois participantes**. Uma confirmação unilateral deixa a troca em *aguardando confirmação*.
- **RN12** — Não é possível abrir nova troca sobre um anúncio durante janela de bloqueio ativa (F13); trocas já agendadas não são canceladas automaticamente.

### Reputação

- **RN13** — Só avalia quem participou de uma troca **concluída**.
- **RN14** — Uma avaliação por participante por troca, imutável após 24 h.
- **RN15** — Ninguém avalia a si mesmo.
- **RN16** — Reputação é a média aritmética das notas recebidas, exibida junto ao volume ("4,8 — 12 avaliações"). Com menos de 3 avaliações, exibe-se "reputação em formação".
- **RN17** — Reputação não é moeda: não é transferível, não é gastável e não desbloqueia funcionalidade.

### Gestão

- **RN18** — Aviso do síndico é visível a todos os moradores do condomínio e apenas a eles.
- **RN19** — Janela de bloqueio tem início, fim e motivo obrigatórios.
- **RN20** — Disputa só é aberta por participante de uma troca, e o desfecho é registrado com justificativa.
- **RN21** — Relatórios do síndico expõem métricas agregadas por unidade; não expõem conteúdo de chat nem texto de avaliação individual sem contexto de disputa.

### Privacidade

- **RN22** — O perfil público expõe: nome de exibição, habilidades, reputação e, opcionalmente, localização (torre/rua). **Nunca** e-mail, telefone ou unidade completa.
- **RN23** — A unidade é **mascarada por padrão**; revelar é ato explícito do morador e reversível.
- **RN24** — Contato entre moradores acontece exclusivamente pelo chat interno (E06).

---

## 7. Épicos e roadmap

| Épico | Nome | Escopo | Features | Sprint |
| :--: | :-- | :-- | :-- | :--: |
| **A** | Fundação e identidade condominial | Scaffold, seed/mock de identidade, perfil | F08 (parcial) | 1 |
| **B** | Mural de anúncios | Publicar, buscar, filtrar | F01, F02, F03 | 2 |
| **C** | Solicitação e negociação | Solicitar, chat, cancelar | F04, F05, F10 | 3 |
| **D** | Conclusão e reputação | Confirmar, avaliar, reputação | F06, F07, F08 | 4 |
| **E** | Notificações | Inbox in-app | F09 | 5 |
| **F** | Painel do síndico | Ranking, avisos, log | F11, F12, F16 | 5 |
| **G** | Governança e mediação | Bloqueio, disputa | F13, F14 | 6 |
| **H** | Relatórios e métricas | Engajamento por unidade | F15 | 6 |

### Marcos

| Marco | Quando | Significado |
| :-- | :-- | :-- |
| **M1 — Esqueleto andante** | Fim da Sprint 1 | Ambiente executável, identidade condominial, perfil público visível no app e na web |
| **M2 — Descoberta** | Fim da Sprint 2 | Um morador encontra outro pelo que ele sabe fazer |
| **M3 — Ciclo completo** | Fim da Sprint 4 | Troca do anúncio à avaliação, ponta a ponta |
| **M4 — Gestão** | Fim da Sprint 5 | O síndico enxerga e comunica |
| **M5 — Entrega** | Fim da Sprint 6 | Governança, relatórios, apresentação final |

> Se algo precisar ser cortado, corta-se de **H** para trás. **A–D são inegociáveis**: sem eles
> não existe produto, apenas telas.

---

## 8. Backlog de produto

Convenção de identificação: `<Épico><nº>` — ex.: `A1`, `B3`. Rótulos no GitHub: `epic-a`…`epic-h`,
`sprint-1`…`sprint-6`, `app`, `web`. Os rótulos `app` e `web` indicam a **jornada** afetada (morador
ou síndico), não um projeto: as duas vivem no mesmo `apps/app`.

### Épico A — Fundação e identidade *(Sprint 1)*

| ID | Título | Pronto quando | Issue |
| :-- | :-- | :-- | :-- |
| **A1** | Scaffold da solução | App e web sobem localmente, a partir do mesmo projeto Expo · API responde *health-check* · BD com usuário, condomínio e papel · README de execução | [#1](https://github.com/jeffpcr-org/Trocas/issues/1) |
| **A2** | Identidade condominial (seed/mock) | Usuários-semente com condomínio, unidade e papel · sessão assume usuário autenticado · seletor técnico de usuário (ferramenta de dev) · papéis distinguíveis e respeitados nas rotas | [#2](https://github.com/jeffpcr-org/Trocas/issues/2) |
| **A3** | Perfil público resumido | Nome e habilidades editáveis no perfil próprio · perfil público com nome, habilidades e reputação (vazia) · unidade mascarada ou opcional | [#3](https://github.com/jeffpcr-org/Trocas/issues/3) |
| **A4** | Qualidade e CI *(sugerido)* | *Lint*, formatação e testes rodam em CI a cada PR · `main` protegida · modelo de PR e de issue | — |
| **A5** | Isolamento multi-tenant verificado *(sugerido)* | Dois condomínios semeados · teste automatizado prova que usuário de um não lê dado do outro | — |

### Épico B — Mural de anúncios *(Sprint 2)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **B1** | Taxonomia de categorias e habilidades | F01/F03 | Categorias semeadas · habilidade tem categoria · exibidas no perfil |
| **B2** | Criar e editar anúncio | F01 | Morador cria oferta ou pedido com título, descrição e categoria · edita e encerra o próprio |
| **B3** | Mural do condomínio | F02 | Lista paginada de anúncios ativos **do condomínio da sessão** · cartão com autor, categoria e reputação |
| **B4** | Busca textual | F02 | Busca por título e descrição · estado vazio tratado |
| **B5** | Filtros por categoria e reputação | F03 | Filtros combináveis · refletidos na URL (web) e no estado (app) |
| **B6** | Mural na web (leitura do síndico) | F02/F16 | Ana vê o mural do seu condomínio em modo leitura |

### Épico C — Solicitação e negociação *(Sprint 3)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **C1** | Solicitar troca | F04 | Solicitação criada a partir de anúncio de terceiro · estado inicial `solicitada` · RN07 aplicada |
| **C2** | Aceitar / recusar solicitação | F04 | Prestador aceita ou recusa com motivo · transições válidas apenas |
| **C3** | Chat interno da troca | F05 | Mensagens entre os dois participantes · histórico persistido · sem expor contato pessoal |
| **C4** | Combinar data, hora e local | F05 | Campos de agendamento na troca · alteração registrada no histórico |
| **C5** | Cancelar com justificativa | F10 | Cancelamento até a confirmação · motivo obrigatório · visível às duas partes |
| **C6** | Minhas trocas | F04/F10 | Lista por estado: solicitadas, em andamento, concluídas, canceladas |

### Épico D — Conclusão e reputação *(Sprint 4)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **D1** | Confirmação bilateral | F06 | Cada parte confirma · troca conclui só com as duas · estado intermediário tratado |
| **D2** | Avaliar a troca | F07 | Nota 1–5 e comentário · RN13–RN15 aplicadas no servidor |
| **D3** | Cálculo e exibição de reputação | F08 | Média e volume no perfil · "reputação em formação" abaixo de 3 avaliações |
| **D4** | Histórico de trocas no perfil | F08 | Contagem de trocas concluídas · sem expor a contraparte sem consentimento |

### Épico E — Notificações *(Sprint 5)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **E1** | Inbox in-app | F09 | Lista de notificações com lida/não lida |
| **E2** | Eventos que notificam | F09 | Nova solicitação, nova mensagem, avaliação recebida, aviso do síndico |
| **E3** | Indicador de não lidas | F09 | Contador no app e na web |

### Épico F — Painel do síndico *(Sprint 5)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **F1** | Ranking de moradores ativos | F11 | Ordenado por trocas concluídas no período · escopo do condomínio |
| **F2** | Mural de comunicados | F12 | Ana publica, edita e despublica aviso · moradores veem no app |
| **F3** | Log de trocas | F16 | Trocas ativas e finalizadas com estado e datas · **sem conteúdo de chat** |

### Épico G — Governança e mediação *(Sprint 6)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **G1** | Janela de bloqueio de trocas | F13 | Período com início, fim e motivo · novas trocas bloqueadas · aviso ao morador |
| **G2** | Abrir disputa | F14 | Participante abre disputa sobre troca · estado registrado |
| **G3** | Mediação e desfecho | F14 | Ana vê o caso, registra decisão e justificativa · acesso auditado |

### Épico H — Relatórios *(Sprint 6)*

| ID | Título | Feature | Pronto quando |
| :-- | :-- | :-- | :-- |
| **H1** | Relatório de engajamento por unidade | F15 | Métricas agregadas por período · exportação simples |
| **H2** | Métricas do produto | — | Painel com as métricas-norte do One Pager §6 |

---

## 9. Mapa de telas

Convenção: `T-<Épico><nº>`. `[A]` = app (morador) · `[W]` = web (síndico). A marcação diz para
quem a tela foi desenhada, não onde ela roda: por sair do mesmo código, toda tela abre no celular e no
navegador, e o layout se adapta à largura (NF16).

### Épico A

| ID | Tela | Cliente | Descrição |
| :-- | :-- | :--: | :-- |
| **T-A01** | Shell + seletor de usuário-semente | A/W | Casca da aplicação. Seletor é **ferramenta de desenvolvimento**, não tela de produto |
| **T-A02** | Meu perfil (edição) | A | Nome de exibição, habilidades, visibilidade da unidade |
| **T-A03** | Perfil público do vizinho | A/W | Nome, habilidades, reputação, localização opcional |

### Épicos seguintes

| ID | Tela | Cliente | Épico |
| :-- | :-- | :--: | :--: |
| **T-B01** | Mural de anúncios | A | B |
| **T-B02** | Detalhe do anúncio | A | B |
| **T-B03** | Criar / editar anúncio | A | B |
| **T-B04** | Busca e filtros | A | B |
| **T-B05** | Mural (leitura do síndico) | W | B |
| **T-C01** | Minhas trocas | A | C |
| **T-C02** | Detalhe da troca | A | C |
| **T-C03** | Chat da troca | A | C |
| **T-C04** | Cancelar troca | A | C |
| **T-D01** | Confirmar realização | A | D |
| **T-D02** | Avaliar troca | A | D |
| **T-D03** | Minha reputação | A | D |
| **T-E01** | Notificações | A/W | E |
| **T-F01** | Painel do síndico | W | F |
| **T-F02** | Ranking de moradores | W | F |
| **T-F03** | Mural de comunicados | W | F |
| **T-F04** | Avisos (visão do morador) | A | F |
| **T-F05** | Log de trocas | W | F |
| **T-G01** | Janelas de bloqueio | W | G |
| **T-G02** | Lista de disputas | W | G |
| **T-G03** | Mediação de disputa | W | G |
| **T-H01** | Relatórios de engajamento | W | H |

---

## 10. Modelo de domínio

### 10.1 Entidades

Todas as entidades de negócio carregam `condominio_id`. Não é redundância: é o que permite
verificar isolamento **junto ao acesso ao dado**, sem depender de percorrer relacionamentos.

```
Condominio ──< Localizacao ──< Unidade ──< Usuario
                                              │
                    ┌─────────────────────────┼──────────────────────┐
                    │                         │                      │
              PerfilMorador           UsuarioHabilidade          Anuncio
                                              │                      │
                                        Habilidade                Troca
                                              │              ┌───────┼────────┐
                                        Categoria      MensagemTroca │   Avaliacao
                                                                  Disputa
```

| Entidade | Campos principais | Observações |
| :-- | :-- | :-- |
| **Condominio** | `id`, `nome`, `tipo` (`vertical_torres` \| `horizontal_ruas`), `cidade`, `uf` | Raiz do *tenant* |
| **Localizacao** | `id`, `condominio_id`, `tipo` (`torre` \| `rua`), `nome` | |
| **Unidade** | `id`, `condominio_id`, `localizacao_id`, `codigo`, `numero`, `complemento` | `codigo` único por condomínio |
| **Usuario** | `id`, `condominio_id`, `unidade_id`, `nome_completo`, `nome_exibicao`, `email`, `papel`, `apto_mascarado`, `ativo` | Espelha a plataforma hospedeira; `email` nunca é público |
| **PerfilMorador** | `usuario_id`, `bio`, `mostra_unidade`, `atualizado_em` | 1:1 com Usuario |
| **Categoria** | `id`, `nome`, `slug`, `ordem` | Global, não por condomínio |
| **Habilidade** | `id`, `categoria_id`, `nome`, `slug` | Taxonomia base semeada |
| **UsuarioHabilidade** | `usuario_id`, `habilidade_id`, `descricao_livre` | N:N |
| **Anuncio** | `id`, `condominio_id`, `autor_id`, `tipo` (`oferta` \| `pedido`), `titulo`, `descricao`, `categoria_id`, `status`, `criado_em` | |
| **Troca** | `id`, `condominio_id`, `anuncio_id`, `solicitante_id`, `prestador_id`, `status`, `agendado_para`, `local`, `confirmado_solicitante`, `confirmado_prestador`, `motivo_cancelamento` | |
| **MensagemTroca** | `id`, `troca_id`, `autor_id`, `corpo`, `criada_em` | Acesso restrito a participantes (RN09) |
| **Avaliacao** | `id`, `condominio_id`, `troca_id`, `avaliador_id`, `avaliado_id`, `nota`, `comentario`, `criada_em` | Única por (`troca_id`, `avaliador_id`) |
| **Aviso** | `id`, `condominio_id`, `autor_id`, `titulo`, `corpo`, `publicado_em`, `despublicado_em` | |
| **JanelaBloqueio** | `id`, `condominio_id`, `inicio`, `fim`, `motivo`, `criado_por` | |
| **Disputa** | `id`, `condominio_id`, `troca_id`, `aberta_por`, `motivo`, `status`, `resolucao`, `resolvida_por` | |
| **Notificacao** | `id`, `condominio_id`, `usuario_id`, `tipo`, `payload`, `lida_em` | |
| **RegistroAuditoria** | `id`, `condominio_id`, `ator_id`, `acao`, `objeto_tipo`, `objeto_id`, `criado_em` | Nunca guarda conteúdo sensível |

### 10.2 Campos públicos vs. internos

| Campo | Perfil público | Sessão própria | Síndico | Justificativa |
| :-- | :--: | :--: | :--: | :-- |
| `nome_exibicao` | ✅ | ✅ | ✅ | Identificação social |
| `nome_completo` | ❌ | ✅ | ✅ | Minimização |
| `email` | ❌ | ✅ | ❌ | E06 / RN24 |
| `unidade.codigo` | ⚠️ opcional | ✅ | ✅ | RN22/RN23 |
| `localizacao.nome` | ✅ | ✅ | ✅ | Referência espacial sem endereço exato |
| Habilidades | ✅ | ✅ | ✅ | É o produto |
| Reputação | ✅ | ✅ | ✅ | E04 |
| Conteúdo de chat | ❌ | Só participante | Só com disputa | RN09 |

> A resposta pública é construída por **lista explícita de campos permitidos**, nunca serializando
> a entidade inteira e removendo o que não pode aparecer.

---

## 11. Máquinas de estado

### 11.1 Anúncio

```
rascunho ──publicar──> ativo ──pausar──> pausado ──retomar──> ativo
                         │                  │
                         └─── encerrar ─────┴──> encerrado (terminal)
```

### 11.2 Troca

```
                          ┌─────────── recusar ──────────> recusada (terminal)
                          │
solicitada ──aceitar──> aceita ──agendar──> agendada ──confirmar (1ª parte)──> aguardando_confirmacao
    │                     │                    │                                        │
    └──── cancelar ───────┴──── cancelar ──────┘                            confirmar (2ª parte)
                          │                                                             │
                          v                                                             v
                     cancelada (terminal)                                      concluida (terminal)
                                                                                        │
                                                                              avaliar / abrir disputa
```

Transições não listadas são inválidas e devem ser **recusadas pelo servidor**, não apenas
escondidas na interface.

### 11.3 Disputa

```
aberta ──síndico assume──> em_mediacao ──registrar desfecho──> resolvida (terminal)
   │
   └── participante desiste ──> encerrada_sem_mediacao (terminal)
```

---

## 12. Dados de semente (mocks)

O repositório traz dois arquivos que simulam o que a plataforma hospedeira entregaria:

| Arquivo | Condomínio | Tipo | Estrutura | Unidades | Usuários |
| :-- | :-- | :-- | :-- | :--: | :--: |
| `mock-condominio-predios-torres-60unidades.csv` | Condomínio Vertical Horizonte (São Paulo/SP) | `vertical_torres` | Torres A, B, C | 60 | 60 |
| `mock-condominio-residencial-ruas-60unidades.csv` | Residencial Jardins do Sol (Campinas/SP) | `horizontal_ruas` | Rua das Acácias, Rua dos Ipês | 60 | 60 |

**Formato:** CSV único por condomínio, com coluna discriminadora `record_type` assumindo
`condominio`, `localizacao`, `unidade` ou `usuario`. As colunas irrelevantes ao tipo vêm vazias.

**Colunas:** `record_type`, `condominio_id`, `condominio_nome`, `condominio_tipo`, `cidade`, `uf`,
`localizacao_id`, `localizacao_tipo`, `localizacao_nome`, `unidade_id`, `unidade_codigo`,
`unidade_numero`, `unidade_complemento`, `usuario_id`, `nome_completo`, `nome_exibicao`, `email`,
`papel`, `apto_mascarado`, `usuario_ativo`.

**Usuários de persona** (presentes nos dois condomínios, com os mesmos `usuario_id`):

| `usuario_id` | Nome | Papel | Vertical | Horizontal |
| :-- | :-- | :-- | :-- | :-- |
| `usr_ana` | Ana Souza Ribeiro | síndico | B-301 | AC-14 |
| `usr_clara` | Clara Mendes Oliveira | morador | A-201 | AC-10 |
| `usr_joao` | Joao Carlos Ferreira ("Seu Joao") | morador | C-501 | IP-21 |
| `usr_bruno` | Bruno Almeida Costa | morador | A-102 | IP-25 |

Os 56 demais são vizinhos de preenchimento (`usr_viz_01` … `usr_viz_56`).

> ⚠️ **Atenção de modelagem:** `usuario_id` **se repete entre os dois condomínios**. A chave
> primária de `Usuario` não pode ser o `usuario_id` do mock isoladamente — use um identificador
> próprio e trate (`condominio_id`, `usuario_id_externo`) como chave única composta. Ignorar isso
> quebra a semeadura do segundo condomínio e mascara falhas de isolamento.

> ⚠️ **Os e-mails dos mocks usam domínios `.local` fictícios** (`@horizonte.local`,
> `@jardins.local`). São dados sintéticos, não pessoais — mas o tratamento no código é o mesmo
> que o de dado real: e-mail não aparece em resposta pública.

---

## 13. Privacidade e LGPD

O produto trata dado pessoal de moradores (nome, unidade, habilidades, histórico de
interações). A disciplina de privacidade é requisito, não bônus.

| Princípio | Como se materializa no Trocas |
| :-- | :-- |
| **Finalidade** | Dados servem exclusivamente à mediação de trocas dentro do condomínio |
| **Minimização** | Coletamos o que a plataforma já tem; não pedimos telefone, CPF nem documento |
| **Necessidade** | Perfil público expõe o mínimo para o vizinho decidir se confia (RN22) |
| **Transparência** | O morador vê o que seu perfil público mostra, exatamente como o vizinho vê |
| **Controle do titular** | Unidade mascarada por padrão; revelar é opt-in reversível (RN23) |
| **Segurança** | Isolamento por condomínio; autorização por objeto; chat interno sem expor contato |
| **Não discriminação** | Reputação não desbloqueia funcionalidade nem restringe acesso (RN17) |
| **Prestação de contas** | Ação de síndico sobre dado de terceiro é auditada (NF07) |

**Direitos do titular no escopo do módulo:** o morador consegue ver e editar o próprio perfil e
sua visibilidade. Exclusão de conta é da **plataforma hospedeira**; quando ela sinalizar
desligamento, o Trocas anonimiza o autor mantendo o registro histórico da troca (o vizinho tem
interesse legítimo no próprio histórico) — a implementar no Épico H.

---

## 14. Processo de trabalho

### 14.1 Cerimônias

| Cerimônia | Quando | Duração | Saída |
| :-- | :-- | :-- | :-- |
| Planejamento | Início da sprint | 1 h | Sprint backlog com meta declarada |
| Daily | Diária | 15 min | Impedimentos visíveis |
| Review / demo | Fim da sprint | 30 min | Fatia vertical demonstrada |
| Retrospectiva | Fim da sprint | 30 min | 1 ação de melhoria assumida por alguém |
| Refinamento | Meio da sprint | 45 min | Próximo épico pronto conforme DoR |

### 14.2 Definition of Ready (DoR)

Uma issue entra na sprint quando:

1. Título no formato `<Épico><nº> - <nome>`;
2. Descreve o **resultado para uma persona**, não a tarefa técnica;
3. Tem critérios de "Pronto quando" verificáveis por observação;
4. Indica telas afetadas (`T-xxx`) ou declara que não há tela;
5. Tem rótulos de épico, sprint e cliente (`app` / `web`);
6. Dependências identificadas e já resolvidas ou na mesma sprint;
7. Cabe em um membro do time em até 2 dias — se não couber, é dividida.

### 14.3 Definition of Done (DoD)

Uma issue fecha quando:

1. Critérios de "Pronto quando" atendidos e demonstrados;
2. Código em PR revisado por outro integrante e aprovado;
3. *Build*, *lint* e testes verdes em CI;
4. **Autorização verificada no servidor** para toda rota nova, com teste de acesso negado;
5. **Nenhuma rota nova sem filtro por `condominio_id`**, com teste de acesso *cross-tenant* negado;
6. Entrada validada por esquema em toda rota nova;
7. Nenhum segredo, credencial ou dado pessoal real em código, log ou histórico do Git;
8. Documentação atualizada (este arquivo, README ou contrato de API, conforme o caso);
9. Toda tela nova ou alterada foi conferida no **celular** (Expo Go ou emulador) **e no navegador**,
   em largura estreita e larga (NF16) — como app e web saem do mesmo código, uma mudança em uma
   sempre aparece na outra.

### 14.4 Convenções do repositório

| Item | Convenção |
| :-- | :-- |
| Branch | `<tipo>/<id-issue>-<slug>` — ex.: `feat/3-perfil-publico` |
| Commits | *Conventional commits*: `feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:` |
| PR | Título referencia a issue (`Closes #3`); descrição diz **o que muda e como verificar** |
| `main` | Protegida: PR obrigatório, 1 aprovação, CI verde |
| Rótulos | `epic-a`…`epic-h`, `sprint-1`…`sprint-6`, `app`, `web`, `bug`, `documentation` |

---

## 15. Rastreabilidade

| Problema | Expectativa | Features | Épicos | Sprints |
| :-- | :-- | :-- | :-- | :-- |
| P01 Isolamento social | E01 | F02, F08 | A, B | 1–2 |
| P02 Talentos subutilizados | E01, E02 | F01, F02, F03 | B | 2 |
| P03 Serviços externos caros | E03 | F02, F03, F04 | B, C | 2–3 |
| P04 Falta de confiança | E04 | F06, F07, F08 | A, D | 1, 4 |
| P05 Organização do síndico | E05 | F11–F16 | F, G, H | 5–6 |
| P06 Baixa adesão | E01, E06 | F09, F11, F12 | E, F | 5 |
| Transversal | E06 | F05, F08 | A, C | 1, 3 |

---

**Documentos relacionados:** `Trocas — One Pager` (síntese executiva) · `Trocas — RFC`
(arquitetura e decisões técnicas)
