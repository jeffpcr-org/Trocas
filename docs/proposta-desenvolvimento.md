# Projeto Trocas

**PO:** Jefferson de Padua Coelho Ribeiro  

---

**Trocas deixa de ser produto isolado** e passa a ser **módulo / funcionalidade** dentro de uma **plataforma de gestão condominial** 

O que muda ?

- Usuários já existem e estão validados.
- Confiança nasce do vínculo condominial já existente.
- A administradora/síndico já paga a plataforma, Trocas passa a ser recurso de retenção e funcionalidade diferencial. 
- Aumenta valor do contrato da plataforma e reduz churn(taxa de cancelamento).

---

## 1. Problemas

### P01 — Isolamento social

Moradores vivem lado a lado, mas não se conhecem nem interagem.

### P02 — Desperdício de talentos locais

Habilidades como marcenaria, idiomas ou informática ficam subutilizadas dentro do próprio condomínio.

### P03 — Dependência de serviços externos caros

Para tarefas simples, o morador busca profissionais fora — muitas vezes quando há alguém próximo que poderia ajudar.

### P04 — Falta de confiança entre vizinhos

Sem reputação e histórico, pedir ou oferecer ajuda a quem não se conhece parece arriscado.

### P05 — Dificuldade de organização do síndico

O síndico não tem visibilidade das trocas, nem um canal claro para intervir em conflitos ou comunicar restrições.

### P06 — Baixa adesão a ações comunitárias

Iniciativas de economia colaborativa falham por falta de engajamento e reconhecimento.

---

## 2. Expectativas

### E01 — Comunidade ativa

Criar conexões reais entre vizinhos, transformando o condomínio em uma comunidade mais ativa.

### E02 — Moeda social sem dinheiro

Valorizar habilidades locais **sem dinheiro real**, usando **reputação e avaliações** como moeda social.

### E03 — Economia para o morador

Reduzir gastos com serviços terceirizados ao aproveitar talentos do próprio prédio.

### E04 — Confiança mensurável

Construir confiança via reputação, avaliações pós-serviço e histórico de trocas.

### E05 — Gestão para o síndico

Dar ao síndico ferramentas de gestão: rankings, avisos, log de trocas e **mediação de conflitos**.

### E06 — Segurança e privacidade

Garantir comunicação interna sem expor contatos pessoais dos moradores fora do sistema.

---

## 3. Funcionalidades

### 3.1 App — Morador (MVP)


| ID      | Ação       | Resultado                                       | Objeto                   |
| ------- | ---------- | ----------------------------------------------- | ------------------------ |
| **F01** | Cadastrar  | minhas habilidades e necessidades               | Anúncio de troca         |
| **F02** | Buscar     | serviços oferecidos por outros                  | Anúncios ativos          |
| **F03** | Filtrar    | por categoria e reputação                       | Lista de anúncios        |
| **F04** | Solicitar  | uma troca com outro morador                     | Serviço desejado         |
| **F05** | Negociar   | data/hora/local via chat interno                | Proposta de troca        |
| **F06** | Confirmar  | a realização do serviço                         | Troca concluída          |
| **F07** | Avaliar    | a experiência e o prestador                     | Serviço concluído        |
| **F08** | Visualizar | minha reputação e a de vizinhos                 | Perfil pessoal / público |
| **F09** | Receber    | notificações (solicitação, mensagem, avaliação) | Inbox in-app             |
| **F10** | Cancelar   | uma troca com justificativa                     | Solicitação / troca      |


### 3.2 Web — Síndico / ADM


| ID      | Ação       | Resultado                                      | Objeto                  | 
| ------- | ---------- | ---------------------------------------------- | ----------------------- |
| **F11** | Visualizar | ranking de moradores mais ativos               | Painel administrativo   |
| **F12** | Publicar   | avisos gerais para o condomínio                | Mural de comunicados    |
| **F13** | Bloquear   | temporariamente as trocas em períodos críticos | Sistema de agendamentos |
| **F14** | Mediar     | conflitos com registro de histórico            | Disputa / reclamação    |
| **F15** | Gerar      | relatórios de engajamento por unidade          | Estatísticas mensais    | 
| **F16** | Visualizar | trocas ativas e finalizadas                    | Log de transações       | 

---


## 4. Fora do MVP (não desenvolver agora)

- créditos virtuais, matchmaking avançado, badges, moderação avançada de chat

---

