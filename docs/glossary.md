# Glossary — Portuguese documents, English code

The product documents in this folder (`one-pager.md`, `documentacao.md`, `rfc-001-arquitetura.md`,
`plano-sprint-1.md`) are written in Portuguese: they are the deliverables of the course and the
audience is the team, the product owner and the professor.

The code is written entirely in English. This file is the bridge. When a document says `troca`, the
code says `Exchange` — and there is exactly one right answer, listed here. Add a row before you
invent a name.

---

## Entities

| Document (pt-BR)     | Code (model)      | Database table       | Note                                   |
| :------------------- | :---------------- | :------------------- | :------------------------------------- |
| Condomínio           | `Condominium`     | `condominium`        | The tenant boundary. Everything has one |
| Localização          | `Location`        | `location`           | A tower or a street                    |
| Unidade              | `Unit`            | `unit`               | Flat or house                          |
| Usuário              | `User`            | `user_account`       | Mirrors the host platform              |
| Perfil do morador    | `ResidentProfile` | `resident_profile`   | 1:1 with `User`                        |
| Categoria            | `Category`        | `category`           | Global, not per tenant                 |
| Habilidade           | `Skill`           | `skill`              | Belongs to a category                  |
| Habilidade do usuário| `UserSkill`       | `user_skill`         | Many-to-many, with free text           |
| Anúncio              | `Listing`         | `listing`            | Offer or request on the board          |
| Troca                | `Exchange`        | `exchange`           | Two participants, own lifecycle        |
| Mensagem da troca    | `ExchangeMessage` | `exchange_message`   | Chat, scoped to one exchange           |
| Avaliação            | `Review`          | `review`             | Score 1–5 plus comment                 |
| Reputação            | `Reputation`      | _computed_           | Not a table: derived from reviews      |
| Aviso                | `Notice`          | `notice`             | Manager's announcement board           |
| Janela de bloqueio   | `BlockWindow`     | `block_window`       | Period with new exchanges suspended    |
| Disputa              | `Dispute`         | `dispute`            | Conflict over an exchange              |
| Notificação          | `Notification`    | `notification`       | In-app inbox                           |
| Registro de auditoria| `AuditLog`        | `audit_log`          | Manager actions on third-party data    |

## Roles and people

| Document (pt-BR) | Code                | Note                                                     |
| :--------------- | :------------------ | :------------------------------------------------------- |
| Morador          | `resident`          | `Role.resident`                                          |
| Síndico          | `manager`           | `Role.manager` — scoped to their own condominium         |
| Usuário-semente  | seed user           | Pre-provisioned from the mock CSVs                       |
| Vizinho          | neighbour           | Used in prose only; the model is `User`                  |

## Fields that are easy to get wrong

| Document (pt-BR)      | Code                | Database column        | Note                                              |
| :-------------------- | :------------------ | :--------------------- | :------------------------------------------------ |
| `condominio_id`       | `condominiumId`     | `condominium_id`       | Always from the session, never from the client     |
| `usuario_id_externo`  | `externalUserId`    | `external_user_id`     | The mock's id. Unique **per condominium** only     |
| `nome_completo`       | `fullName`          | `full_name`            | Never public                                      |
| `nome_exibicao`       | `displayName`       | `display_name`         | Public                                            |
| `apto_mascarado`      | `mockUnitLabel`     | `mock_unit_label`      | See the warning below                             |
| `mostra_unidade`      | `showsUnit`         | `shows_unit`           | `false` by default (RN23)                         |
| `ativo`               | `active`            | `active`               | Soft-deleted users keep their history             |
| `nota`                | `score`             | `score`                | 1–5, enforced by a check constraint               |
| `motivo_cancelamento` | `cancellationReason`| `cancellation_reason`  | Required to cancel (RN10)                         |

> **`apto_mascarado` is not a boolean.** In the mock CSVs the column holds a display string, and
> the two files disagree on what it contains: the vertical condominium stores the full unit code
> (`B-301`), the horizontal one sometimes the bare number (`14`) and sometimes the code (`AC-12`).
> It is imported verbatim as `mockUnitLabel` for fidelity with the source and **nothing reads it**.
> Unit visibility is decided by `ResidentProfile.showsUnit`, which defaults to `false`.

## States

| Document (pt-BR)          | Code (enum value)         |
| :------------------------ | :------------------------ |
| rascunho / ativo / pausado / encerrado | `draft` / `active` / `paused` / `closed` |
| solicitada                | `requested`               |
| aceita                    | `accepted`                |
| recusada                  | `declined`                |
| agendada                  | `scheduled`               |
| aguardando_confirmacao    | `awaiting_confirmation`   |
| concluida                 | `completed`               |
| cancelada                 | `cancelled`               |
| aberta / em_mediacao / resolvida / encerrada_sem_mediacao | `open` / `in_mediation` / `resolved` / `closed_without_mediation` |
| oferta / pedido           | `offer` / `request`       |
| vertical_torres / horizontal_ruas | `vertical_towers` / `horizontal_streets` |
| torre / rua               | `tower` / `street`        |

## Reputation states (RN16)

| Document (pt-BR)      | Code                | When                     |
| :-------------------- | :------------------ | :----------------------- |
| sem avaliações        | `no_reviews`        | zero reviews received    |
| reputação em formação | `forming`           | one or two reviews        |
| —                     | `established`       | three or more reviews     |

## Requirement identifiers

Identifiers keep their document form everywhere, including in code comments and test names, because
they are how the team and the professor refer to them: `F01`–`F16` (features), `RN01`–`RN24`
(business rules), `NF01`–`NF15` (non-functional), `P01`–`P06` (problems), `E01`–`E06`
(expectations), `T-A01` (screens), `A1`–`H2` (backlog items), `RT1`–`RT10` (technical risks),
`Q1`–`Q8` (open questions in the RFC).

A test that enforces a rule names it:

```ts
it('rejects a review of an exchange that is not completed (RN13)', async () => {
```

## Paths that changed

RFC-001 §16 sketches the tree with Portuguese folder names. The code uses English; the shape is
the same.

| RFC §16    | Repository  |
| :--------- | :---------- |
| `dados/`   | `data/`     |
| `src/sessao/`  | `src/session/`  |
| `src/dominio/` | `src/domain/`   |
| `src/rotas/`   | `src/routes/`   |
| `src/saida/`   | `src/output/`   |
| `src/infra/`   | `src/infra/`    |
| `testes/`      | `tests/`        |
