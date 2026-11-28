# Rodar o Trocas (painel do síndico) neste computador

> **Para o Claude que está lendo isto:** a pessoa que te passou este arquivo quer ver o **site do
> síndico** funcionando no computador dela, no navegador. Siga os passos abaixo, na ordem, na pasta
> onde este arquivo está (a raiz do projeto Trocas). Fale com ela em português.

## O que é isto

O Trocas é um app de troca de serviços entre vizinhos de um condomínio. O "site do síndico" é a mesma
aplicação (Expo, versão web) com uma área extra, **Painel**, que só aparece para o usuário com papel de
síndico. Não é um site publicado: roda **local**, em `http://localhost:8081`, e conversa com uma API local
(`http://localhost:3333`) que usa um banco PostgreSQL em Docker.

Em janela com **1024 px ou mais de largura** o app mostra a versão desktop (menu lateral, tabela de
trocas). Em janela mais estreita mostra a versão de celular.

## Regras

- **Não faça commit, push, nem mude código do projeto.** O objetivo é só rodar.
- **Não exponha nada para a internet nem para a rede local** (nada de túnel, ngrok, `0.0.0.0`, port
  forwarding). A API está em modo de teste: qualquer pessoa escolhe ser qualquer usuário, sem senha. Ela
  só pode ficar acessível neste computador.
- **Nunca imprima a senha do banco** no chat. Ela fica só no arquivo `.env`.
- Não use `docker volume rm`, `docker compose down -v`, `db:reset` nem comandos do Prisma que apaguem
  dados. Se algo parecer exigir isso, pare e pergunte à pessoa.
- Se faltar um programa (Node, Docker), diga o que instalar e espere. Não instale por conta própria
  sem a pessoa concordar.

## Passo 1 — Conferir os programas

| Programa       | Versão                        | Como conferir |
| :------------- | :---------------------------- | :------------ |
| Node.js        | **24.x** (o projeto exige 24) | `node -v`     |
| npm            | 11 ou mais                    | `npm -v`      |
| Docker Desktop | qualquer recente, **aberto**  | `docker info` |

- Se o Node não for 24, peça para a pessoa instalar a versão 24 (nvm-windows: `nvm install 24` e
  `nvm use 24`; macOS/Linux com nvm: o `.nvmrc` do projeto já diz `24`).
- Se `docker info` der erro de pipe ou socket, o Docker Desktop não está aberto: peça para abrir e
  esperar o ícone da baleia ficar estável.

## Passo 2 — Instalar as dependências

Na raiz do projeto:

```bash
npm install
```

Leva alguns minutos. Um aviso de `allow-scripts` no final é esperado e inofensivo.

## Passo 3 — Criar o `.env` da API

A pasta que a pessoa recebeu **não tem** o arquivo `.env` (ele guarda uma senha local e não é
compartilhado). Crie um novo a partir do exemplo:

PowerShell:

```powershell
Copy-Item .env.example .env
```

bash / zsh:

```bash
cp .env.example .env
```

Gere uma senha para o banco **local** desta pessoa e coloque-a no `.env` sem mostrá-la no chat. Em
PowerShell, por exemplo:

```powershell
$senha = node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
$texto = (Get-Content .env -Raw) -replace '(?m)^POSTGRES_PASSWORD=.*', "POSTGRES_PASSWORD=$senha"
[System.IO.File]::WriteAllText("$PWD\.env", $texto, [System.Text.UTF8Encoding]::new($false))
```

Esse trecho grava em UTF-8 **sem BOM** e funciona no Windows PowerShell 5.1 e no PowerShell 7. Em
bash, `sed -i` com a senha gerada por `node -e` faz o mesmo.

Pontos de atenção:

- O arquivo precisa ser **UTF-8 sem BOM**. Com BOM, a API diz que a primeira variável está faltando.
  Notepad e `Set-Content -Encoding UTF8` (no PowerShell 5.1) adicionam BOM.
- Confira que `POSTGRES_USER=trocas` e que `POSTGRES_PASSWORD` não ficou como o texto de exemplo.
- Não mexa nas outras linhas. `CORS_ALLOWED_ORIGINS=http://localhost:8081` já está certo para o site.

## Passo 4 — Subir o banco e a API

Com o Docker Desktop aberto:

```bash
npm run stack:up
```

Esse comando cria o banco, aplica as migrações, carrega os dois condomínios de teste (120 moradores) e
um mural de demonstração (anúncios, trocas, conversas, avaliações e avisos), e sobe a API em
`127.0.0.1:3333`. A primeira vez baixa imagens e leva alguns minutos. Rodar de novo é seguro.

Confira que a API respondeu:

PowerShell:

```powershell
curl.exe -s localhost:3333/health
```

bash / zsh:

```bash
curl -s localhost:3333/health
```

O esperado é `{"status":"ok","database":"ok","authMode":"mock"}`. Se a resposta for diferente,
veja `npm run stack:logs` antes de seguir.

## Passo 5 — Configurar o site

O site precisa saber onde está a API:

PowerShell:

```powershell
Copy-Item apps/app/.env.example apps/app/.env
```

bash / zsh:

```bash
cp apps/app/.env.example apps/app/.env
```

Confira que `apps/app/.env` contém `EXPO_PUBLIC_API_URL=http://localhost:3333`. Esse valor é lido
quando o Expo inicia, então se mudar depois, reinicie o servidor do site.

## Passo 6 — Rodar o site

```bash
cd apps/app
npm run web
```

Deixe esse terminal aberto. Na primeira vez a compilação pode levar alguns minutos. Quando a porta
`8081` responder, abra no navegador:

```text
http://localhost:8081
```

Se o navegador não abrir sozinho, peça para a pessoa abrir o endereço. Se você tiver um navegador
embutido, pode abrir por ele.

## Passo 7 — Entrar como síndico

1. Na tela "Quem você quer ser?", escolha **Ana** com a etiqueta **Síndico**. Há duas: uma no
   _Condominio Vertical Horizonte_ e outra no _Residencial Jardins do Sol_. Qualquer uma serve.
2. Clique em **Painel** no menu lateral. Esse item só existe para síndicos.
3. No painel: ranking dos moradores mais ativos (com filtro de período), o log de trocas em tabela
   (com filtro por estado) e o botão **Gerenciar avisos**, que abre a tela de publicar, editar e retirar
   avisos.

Para a versão desktop aparecer, a janela do navegador precisa ter **1024 px ou mais** de largura.

Observação: se a página for recarregada (F5), a identidade escolhida se perde. É só escolher a Ana de
novo.

## Se algo der errado

| Sintoma                                            | O que fazer                                                                                        |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| "API indisponível" ou "Sem conexão com o servidor" | Confira `curl localhost:3333/health`. Se falhar: Docker aberto? `npm run stack:up` de novo.        |
| `docker info` dá erro                              | Docker Desktop não está aberto.                                                                    |
| API reclama de variável faltando no `.env`         | O arquivo está com BOM. Regrave como UTF-8 sem BOM.                                                |
| `stack:up` falha por senha do banco                | Já existe um volume antigo com outra senha. **Pergunte à pessoa** antes de apagar qualquer volume. |
| Página em branco ou desatualizada no navegador     | Pare o servidor e rode `npx expo start --web --clear` dentro de `apps/app`.                        |
| A porta 8081 ou 3333 já está em uso                | Descubra qual programa a usa e diga à pessoa. Não mate processos que você não reconhece.           |
| A tela mostra o layout de celular                  | A janela tem menos de 1024 px. Pedir para maximizar.                                               |

## Quando terminar

Diga à pessoa, em poucas linhas: o endereço (`http://localhost:8081`), quem escolher (Ana, Síndico) e
como parar tudo:

- Parar o site: `Ctrl+C` no terminal onde rodou `npm run web`.
- Parar o banco e a API (os dados ficam guardados): `npm run stack:down` na raiz do projeto.

Para abrir de novo outro dia: Docker Desktop aberto, `npm run stack:up` na raiz e `npm run web` em
`apps/app`.
