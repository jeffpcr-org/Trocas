# Checklist de acessibilidade (NF10)

> **NF10 — Acessibilidade.** Contraste mínimo AA, alvos de toque ≥ 44 px, navegação por teclado na
> web. Verificação: checklist por tela no DoD.

Revisão feita em 25/11/2026 sobre o código da `development` (Sprint final, issue #33). Toda tela sai
dos mesmos componentes (`src/components/ui` e `src/components/layout`), então a maior parte dos
critérios é garantida uma vez, no componente, e conferida tela a tela no uso.

## 1. Como cada critério é verificado

| Critério                     | Regra                                                                                                                                            | Como é garantido                                                                                                                                                                                                                                                                                                                                                                           |
| :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Contraste do texto**       | ≥ 4,5:1 (WCAG 1.4.3), nos temas claro e escuro                                                                                                   | Teste automático `apps/app/src/theme/contrast.test.ts`: calcula a razão de cada par cor-do-texto × fundo que o app desenha (texto, texto secundário, verde, barro, vermelho, selos). Roda em todo PR. Menor valor medido: **4,72:1** (texto secundário sobre o fundo vermelho-claro de um selo).                                                                                             |
| **Contraste de controles**   | ≥ 3:1 (WCAG 1.4.11) para a borda de campos, interruptor desligado, chip não selecionado, estrela da avaliação e anel de foco                      | Mesmo teste. Nova cor `controlBorder` (claro `#857D6E`, escuro `#737F77`) só para bordas que identificam um controle; a borda dos cartões continua decorativa.                                                                                                                                                                                                                              |
| **Alvos de toque**           | ≥ 44 × 44 px                                                                                                                                     | `minTouchTarget = 44` em `theme/tokens.ts`, aplicado em `Button`, `Chip`, `StarRating` (cada estrela), `TextField` (50 px), botão Voltar, itens do seletor de usuário e do ranking. Cartões clicáveis (anúncio, troca, alerta, disputa, pessoa) têm mais de 44 px de altura pelo conteúdo.                                                                                                     |
| **Teclado na web**           | Todo elemento clicável é alcançável com Tab, ativado com Enter/Espaço, e mostra onde o foco está                                                   | Todo `Pressable` tem `accessibilityRole` (o react-native-web o torna focável, `tabindex="0"`, e ativa com Enter/Espaço). Anel de foco visível (WCAG 2.4.7) instalado em `providers/focus-ring.ts`: contorno de 3 px na cor da marca com `:focus-visible`, que aparece só para quem navega pelo teclado. Teste `providers/focus-ring.test.ts`.                                                    |
| **Leitor de tela** (extra)   | Todo controle tem nome; estado anunciado; cor nunca é a única informação                                                                         | `accessibilityLabel` em todos os botões e cartões; `accessibilityState` em chips (selecionado), botões (desabilitado/carregando) e estrelas; mensagens de erro com `accessibilityLiveRegion`; selos de status sempre com texto; ícones das abas decorativos, com o rótulo ao lado.                                                                                                             |

## 2. Checklist por tela

Legenda: ✅ atende · ⚠️ atende com observação · 🔧 corrigido nesta revisão.

| Tela                                         | Contraste AA | Alvos ≥ 44 px | Teclado (web) | Observações                                                                                                                     |
| :------------------------------------------- | :----------: | :-----------: | :-----------: | :------------------------------------------------------------------------------------------------------------------------------ |
| **T-A01** Shell + seletor de usuário-semente |      ✅      |      ✅       |      ✅       | Cada pessoa é um botão com nome e condomínio no rótulo. Abas com rótulo de texto sempre visível.                                |
| **T-A02** Meu perfil (edição)                |      🔧      |      ✅       |      ✅       | Interruptor "mostrar unidade" desligado passou a usar `controlBorder` (antes 1,4:1). Campos com borda 3:1.                       |
| **T-A03** Perfil público do vizinho          |      ✅      |      ✅       |      ✅       | Reputação escrita por extenso, não só estrelas.                                                                                 |
| **T-B01** Mural de anúncios                  |      ✅      |      🔧       |      ✅       | Chips de filtro tinham 40 px; agora 44 px. "Ofereço/Preciso" com texto, não só cor.                                             |
| **T-B02** Detalhe do anúncio                 |      ✅      |      ✅       |      ✅       | Cartão do autor é um botão com rótulo "Ver perfil: nome".                                                                       |
| **T-B03** Criar / editar anúncio             |      🔧      |      🔧       |      ✅       | Borda dos campos 3:1; chips de categoria/tipo com 44 px. Rótulo visível acima de cada campo, erro anunciado.                    |
| **T-B04** Busca e filtros                    |      ✅      |      🔧       |      ✅       | Mesmos chips (44 px), com estado "selecionado" anunciado.                                                                       |
| **T-B05** Mural (leitura do síndico)         |      ✅      |      🔧       |      ✅       | Mesma tela do mural.                                                                                                            |
| **T-C01** Minhas trocas                      |      ✅      |      🔧       |      ✅       | Chips de grupo com 44 px; status em selo com texto.                                                                             |
| **T-C02** Detalhe da troca                   |      ✅      |      ✅       |      ✅       | Inclui o histórico de datas e locais (C7) e as disputas, ambos texto.                                                           |
| **T-C03** Chat da troca                      |      🔧      |      ✅       |      ✅       | Campo de mensagem com borda 3:1; "minha mensagem" × "dele" indicado por posição e nome, não só cor.                             |
| **T-C04** Cancelar troca                     |      🔧      |      ✅       |      ✅       | Motivo obrigatório num campo rotulado; erro anunciado.                                                                          |
| **T-D01** Confirmar realização               |      ✅      |      ✅       |      ✅       | Botões com rótulo completo.                                                                                                     |
| **T-D02** Avaliar troca                      |      ✅      |      ✅       |      ⚠️       | Cada estrela é focável e tem 44 px, rótulo "N de 5" e estado selecionado. As setas do teclado não trocam a nota: usa-se Tab + Enter. |
| **T-D03** Minha reputação                    |      ✅      |      ✅       |      ✅       | Na tela de perfil.                                                                                                              |
| **T-E01** Notificações                       |      ✅      |      ✅       |      ✅       | "Não lida" também em texto no rótulo, não só a bolinha. Contador na aba.                                                        |
| **T-F01** Painel do síndico                  |      ✅      |      🔧       |      ✅       | Chips de período com 44 px.                                                                                                     |
| **T-F02** Ranking de moradores               |      ✅      |      ✅       |      ✅       | Cada linha é um botão com posição, nome e número de trocas no rótulo.                                                           |
| **T-F03** Mural de comunicados               |      🔧      |      ✅       |      ✅       | Campos de título e texto com borda 3:1.                                                                                         |
| **T-F04** Avisos (visão do morador)          |      ✅      |      ✅       |      ✅       | Somente leitura.                                                                                                                |
| **T-F05** Log de trocas                      |      ✅      |      🔧       |      ✅       | Linhas de 52 px; chips de filtro com 44 px.                                                                                     |
| **T-G01** Janelas de bloqueio                |      🔧      |      ✅       |      ✅       | Campos com borda 3:1.                                                                                                           |
| **T-G02** Lista de disputas                  |      ✅      |      🔧       |      ✅       | Chips de filtro com 44 px; status em selo com texto.                                                                            |
| **T-G03** Mediação de disputa                |      🔧      |      ✅       |      ✅       | Campo da decisão com borda 3:1. Ler o chat é um botão explícito (e auditado).                                                   |
| **T-H01** Relatórios de engajamento          |      ✅      |      🔧       |      🔧       | Chips de período com 44 px. Setas ‹ › têm rótulo "Mês anterior a…". A rota não estava no navegador protegido — corrigido.       |

## 3. O que foi corrigido nesta revisão

1. **Chips com 40 px** → 44 px (`components/ui/Chip.tsx`). Afetava todos os filtros.
2. **Borda de campos, interruptor desligado e chip com 1,2–1,5:1** → nova cor `controlBorder`, ≥ 3:1 nos dois temas.
3. **Foco do teclado invisível em alguns navegadores** → anel de foco de 3 px com `:focus-visible`.
4. **Teste automático de contraste** → qualquer mudança de cor que derrube um par abaixo de AA quebra o CI.
5. **Rota `/manager/reports` fora do `Stack.Protected`** → registrada junto às outras telas do síndico.

## 4. Conferência manual (DoD)

O que os testes não substituem, para fazer no navegador ao fechar cada tela:

- [ ] Percorrer a tela só com **Tab / Shift+Tab**: a ordem segue a leitura e o anel de foco aparece em
      cada parada.
- [ ] Ativar cada botão com **Enter** e **Espaço**.
- [ ] Ampliar o navegador para **200%**: nada some nem sobrepõe (NF16 cobre a largura de 360 px).
- [ ] No celular, ligar o **TalkBack/VoiceOver** e ouvir o rótulo dos botões da tela.

Pendência registrada: a nota da avaliação (T-D02) aceita Tab + Enter, mas não as setas do teclado,
como faria um grupo de rádio nativo. Não impede o uso, então fica como melhoria fora do MVP.
