# Trocas — One Pager

**Produto:** Trocas — módulo de trocas de serviços e habilidades entre vizinhos
**Contexto:** funcionalidade dentro de uma plataforma de gestão condominial já existente
**PO:** Jefferson de Padua Coelho Ribeiro
**Disciplina:** Laboratório de Desenvolvimento Multiplataforma
**Versão:** 1.0 — 18/09/2026
**Status:** Em desenvolvimento — Sprint 1 (Épico A)

---

## 1. O problema

Em um condomínio de 60+ unidades convivem centenas de pessoas que **não se conhecem**. O resultado
é um paradoxo cotidiano: o morador do 5º andar paga R$ 150 a um técnico externo para um conserto
que o vizinho do 1º andar faria de graça — e nenhum dos dois sabe da existência do outro.

Seis problemas sustentam esse paradoxo:

| ID | Problema | Efeito prático |
| :-- | :-- | :-- |
| **P01** | Isolamento social | Moradores vivem lado a lado sem interagir |
| **P02** | Desperdício de talentos locais | Marcenaria, idiomas, informática ficam subutilizados |
| **P03** | Dependência de serviços externos caros | Gasto evitável com terceiros para tarefas simples |
| **P04** | Falta de confiança entre vizinhos | Sem reputação, pedir ajuda a um desconhecido parece arriscado |
| **P05** | Dificuldade de organização do síndico | Sem visibilidade das trocas nem canal para intervir |
| **P06** | Baixa adesão a ações comunitárias | Iniciativas colaborativas morrem por falta de engajamento |

**O problema raiz é confiança, não tecnologia.** Plataformas genéricas de troca (OLX, grupos de
WhatsApp, Facebook Marketplace) falham no condomínio exatamente porque não resolvem P04: quem é
essa pessoa, ela mora mesmo aqui, e o que acontece se der errado?

---

## 2. A decisão que define o produto

> **Trocas deixa de ser um produto isolado e passa a ser um módulo dentro de uma plataforma de
> gestão condominial.**

Essa única decisão muda a economia e o risco do produto inteiro:

| Dimensão | Como produto isolado | Como módulo da plataforma |
| :-- | :-- | :-- |
| **Aquisição de usuários** | Custo alto, partindo do zero | Zero — a base já existe e está validada |
| **Confiança (P04)** | Precisa ser construída do nada | Nasce do vínculo condominial já verificado |
| **Identidade** | Cadastro, login, verificação, KYC | Herdada da plataforma — **não existe tela de login no Trocas** |
| **Monetização** | Assinatura ou comissão por troca | Nenhuma direta: a administradora já paga a plataforma |
| **Valor para o negócio** | Receita nova e incerta | Retenção, diferencial competitivo, redução de *churn* |
| **Massa crítica** | Precisa de milhares de usuários | 60 unidades num condomínio já é um mercado viável |

**Consequência de escopo:** autenticação, cadastro, verificação de identidade e cobrança estão
**fora** do projeto. O time gasta 100% do esforço no que é específico do domínio de trocas.

---

## 3. Proposta de valor

**Para o morador:** *"Descubra que o vizinho sabe fazer o que você precisa — e faça valer o que
você sabe fazer."* Economia real, sem dinheiro trocando de mãos.

**Para o síndico:** *"Uma comunidade mais ativa, com visibilidade e controle."* Ranking,
comunicados, log de trocas e mediação de conflitos — sem virar refém de grupos de WhatsApp.

**Para a administradora:** *"Um motivo a mais para o contrato ser renovado."* Funcionalidade
diferencial que aumenta engajamento diário na plataforma.

### O mecanismo: reputação como moeda social

Não há créditos virtuais, não há dinheiro, não há câmbio. A contrapartida de uma troca é
**reputação** — avaliações pós-serviço que ficam ligadas ao perfil do morador dentro do
condomínio. Isso é deliberado:

- Elimina a complexidade regulatória e fiscal de um meio de pagamento;
- Ataca P04 diretamente: a confiança vira um dado observável antes da troca;
- Ataca P06: reconhecimento público é o combustível de engajamento comunitário.

---

## 4. Personas

| Persona | Papel | Perfil | Necessidade central |
| :-- | :-- | :-- | :-- |
| **Clara** | Morador | Nova no condomínio, 30 anos, trabalha em casa | Conhecer vizinhos e resolver pequenas demandas sem gastar |
| **Seu João** | Morador | Aposentado, marceneiro, mora há 20 anos | Ser útil, ocupar o tempo, ser reconhecido |
| **Bruno** | Morador | Jovem, rotina corrida, usa o app no celular | Resolver rápido, com o mínimo de fricção |
| **Ana** | Síndica | Gestora do condomínio, usa a web | Visibilidade, comunicação e poder de intervenção |

*(Personas alinhadas com os usuários-semente dos mocks do repositório: `usr_clara`, `usr_joao`,
`usr_bruno`, `usr_ana`.)*

---

## 5. Escopo

### No MVP

**App — Morador (F01–F10):** cadastrar habilidades e anúncios, buscar e filtrar serviços,
solicitar troca, negociar por chat interno, confirmar realização, avaliar, ver reputação,
receber notificações in-app, cancelar com justificativa.

**Web — Síndico/ADM (F11–F16):** ranking de moradores ativos, mural de comunicados, bloqueio
temporário de trocas, mediação de conflitos com histórico, relatórios de engajamento por
unidade, log de trocas ativas e finalizadas.

### Fora do MVP (decisão explícita)

Créditos virtuais · matchmaking avançado · *badges* e gamificação · moderação automatizada de
chat · pagamentos · avaliação entre condomínios · app do síndico · notificações *push* externas
(e-mail/SMS).

### Fora do projeto (é da plataforma hospedeira)

Cadastro · login · verificação de identidade · gestão de unidades e moradores · cobrança.

---

## 6. Como medimos sucesso

| Métrica | Pergunta que responde | Meta de referência (piloto de 60 unidades / 90 dias) |
| :-- | :-- | :-- |
| **Unidades ativas** | O condomínio adotou? | ≥ 30% das unidades com ao menos 1 anúncio ou solicitação |
| **Trocas concluídas** | O produto entrega o resultado? | ≥ 20 trocas com confirmação nos dois lados |
| **Taxa de conclusão** | O funil não vaza? | ≥ 60% das solicitações aceitas viram troca concluída |
| **Cobertura de avaliação** | A moeda social circula? | ≥ 80% das trocas concluídas avaliadas |
| **Tempo até a 1ª resposta** | A experiência é viva? | Mediana < 12h entre solicitação e resposta |
| **Disputas abertas** | O mecanismo de confiança funciona? | < 5% das trocas concluídas |
| **Retenção do síndico** | A gestão usa? | Ana acessa o painel ≥ 1×/semana |

> **Métrica-norte:** *trocas concluídas e avaliadas por unidade ativa por mês.* É a única que
> prova, ao mesmo tempo, que houve descoberta (P01/P02), economia (P03) e confiança (P04).

---

## 7. Riscos principais

| Risco | Impacto | Mitigação |
| :-- | :-- | :-- |
| **Mural vazio no lançamento** (*cold start*) | Alto | Seed de habilidades por categoria; síndico convida os primeiros; mural mostra "procuro" além de "ofereço" |
| **Vazamento de dado pessoal entre vizinhos** | Alto | Perfil público mínimo; unidade mascarada por padrão; chat interno sem expor telefone/e-mail (E06) |
| **Vazamento entre condomínios** (*multi-tenant*) | Crítico | `condominio_id` obrigatório e verificado no servidor em toda leitura e escrita — ver RFC §7 |
| **Conflito real entre vizinhos** | Alto (reputacional) | Fluxo de disputa com mediação do síndico e histórico auditável (F14) |
| **Reputação usada como retaliação** | Médio | Só participante de troca concluída avalia; avaliação única; visível ao síndico para mediação |
| **Mock de identidade vazar para produção** | Crítico | Seletor de usuário é ferramenta de desenvolvimento, bloqueada por *feature flag* que falha fechada — ver RFC §6 |
| **Escopo do time acadêmico** (6 sprints) | Médio | Épicos A–H com fatias verticais demonstráveis; A–D entregam o ciclo completo de troca |

---

## 8. Plano em uma linha

Seis sprints, oito épicos, uma fatia vertical demonstrável por sprint.

| Sprint | Épico | Entrega demonstrável |
| :-- | :-- | :-- |
| **1** | **A — Fundação e identidade** | App e web sobem (mesmo projeto Expo), usuário condominial existe, perfil público visível |
| **2** | **B — Mural de anúncios** | Clara publica uma habilidade; Bruno encontra e filtra |
| **3** | **C — Solicitação e negociação** | Bruno solicita, Seu João aceita, combinam por chat |
| **4** | **D — Conclusão e reputação** | Troca confirmada, avaliada, reputação aparece no perfil |
| **5** | **E + F — Notificações e painel do síndico** | Ana vê ranking, publica aviso e acompanha o log |
| **6** | **G + H — Governança e relatórios** | Ana bloqueia período crítico, medeia disputa, extrai relatório |

Após o Sprint 4 existe um **produto coerente de ponta a ponta**: o ciclo completo da troca. Os
sprints 5 e 6 acrescentam a camada de gestão e governança.

---

## 9. O que precisamos decidir agora

1. ~~**Stack multiplataforma**~~ — ✅ **decidido:** um só app em React Native com Expo, que gera o
   app do morador (Android/iOS) e a web do síndico a partir do mesmo código, com foco no celular.
   Ver RFC D5–D6 (emenda 1.1).
2. **Unidade visível ou mascarada por padrão** — é requisito de privacidade (E06), não preferência de UI. Proposta: **mascarada por padrão, o morador escolhe revelar**.
3. **Habilidades: texto livre ou taxonomia** — afeta F03 (filtro por categoria). Proposta: **taxonomia fechada + campo livre complementar**.
4. **Qual condomínio-semente é o de demonstração** — os mocks trazem dois (vertical/torres e horizontal/ruas). Proposta: **semear os dois** para provar isolamento multi-tenant já na Sprint 1.

---

**Documentos relacionados:** `Trocas — Documentação` (requisitos, backlog, modelo de dados) ·
`Trocas — RFC` (arquitetura e decisões técnicas) · repositório `jeffpcr-org/Trocas`
