<div align="center">

<img src="docs/banner.svg" alt="Ownbrief: seus sites, num só lugar" width="100%">

**Agregador de notícias RSS/Atom.** Cadastre suas fontes, e o backend baixa, normaliza e
organiza os artigos em pastas, com leitura, favoritos e busca no mesmo lugar.

<img src="docs/dark-theme.png" alt="Ownbrief com filtros, lista de artigos e leitor com imagem de capa" width="100%">
<img src="docs/white-theme.png" alt="Ownbrief com filtros, lista de artigos e leitor abertos" width="100%">

</div>

## Objetivo e tema

**Ownbrief** (_own_ + _brief_) centraliza a leitura de várias fontes de notícias. O usuário
cadastra URLs de feeds RSS/Atom, e a aplicação baixa o XML, valida, normaliza e apresenta os
itens em três painéis: fontes, lista e leitor.

O domínio tem regra de negócio real: ingestão de XML de terceiros, desduplicação por `guid`
(com fallback para o link), falhas parciais de rede que não podem interromper a
sincronização, contadores de não lidos e estado operacional por feed.

A interface fala português, inglês e espanhol, com tema claro e escuro persistido.

## Funcionalidades

**Fontes e organização**

- Cadastro de feed por URL, com download e validação do XML antes de persistir.
- Pastas com contadores de feeds e de não lidos, renomeação e exclusão.
- Exclusão de feed com confirmação e remoção dos artigos em cascata.
- Movimentação de feeds entre pastas, inclusive por arrastar e soltar.

**Ingestão**

- Sincronização de um feed ou de todos, isolada por feed.
- Atualização automática diária ou semanal, com vários horários por dia.
- Desduplicação por `guid` ou link.
- Estado por feed: último sucesso e último erro.

**Leitura**

- Filtros por feed, pasta, lido, favorito, busca e período, com paginação.
- Leitor com autor, tempo de leitura e conteúdo completo.
- Marcar lido e favorito, individualmente ou em lote.
- Atalhos `j`/`k`, `m`, `s`, `⌘K` e `Esc`, tema de leitura ajustável e layout responsivo.

## Tecnologias

| Camada            | Stack                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| Backend           | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 16, Pydantic, httpx, feedparser, Poetry |
| Frontend          | React 18, TypeScript, Vite, React Router, CSS Modules, Vitest, Testing Library, Playwright      |
| Infra e qualidade | Docker Compose, nginx, GitHub Actions, Ruff, Biome                                              |

## Arquitetura no Umbrel

```mermaid
flowchart LR
    B["Navegador"]
    subgraph compose["docker compose"]
        W["web<br/>nginx :3080"]
        A["api<br/>FastAPI :8000"]
        D[("db<br/>PostgreSQL 16")]
    end
    F["Feeds RSS/Atom"]

    B -->|"HTTP :3080"| W
    W -->|"HTTP :8000/api/v1"| A
    A -->|"SQLAlchemy"| D
    A -->|"httpx + feedparser"| F
```

O navegador consome o build estático servido pelo nginx, que encaminha as requisições de
`/api/v1` para a API. No backend, o fluxo é `endpoint -> service -> repository -> model`: o
endpoint não abre query, o repository não faz commit e o service controla a transação.

## Estrutura do repositório

```text
.
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # folders, feeds, articles, stats
│   │   ├── core/               # settings, database, erros
│   │   ├── models/             # tabelas SQLAlchemy
│   │   ├── schemas/            # contratos Pydantic
│   │   ├── repositories/       # consultas, sem commit
│   │   └── services/           # regra de negócio e transação
│   ├── alembic/versions/       # migrações
│   └── tests/                  # suíte offline
├── frontend/
│   ├── src/                    # api, components, hooks, i18n, lib, pages
│   └── e2e/                    # Playwright
├── scripts/seed-e2e.sql
├── docs/                       # banner e capturas de tela
├── compose.umbrel.yaml         # produção no Umbrel com Dockge
├── compose.arcane.yaml         # produção no Arcane com Git Sync, imagens do GHCR
├── docker-compose.yml
├── Makefile
└── .env.example
```

## Pré-requisitos

- Docker e Docker Compose.
- Python 3.12 e Poetry 2.x, para desenvolvimento local e testes.
- Node.js 20+ e npm.

## Variáveis de ambiente

Todas as variáveis estão em [`.env.example`](.env.example); `make env` copia o arquivo para
`.env`. Apenas `DATABASE_URL` e `CORS_ORIGINS` são obrigatórias e não têm valor padrão.
Dentro do Compose, a API recebe `DATABASE_URL` com host `db`; localmente, use `localhost`.
Nenhum segredo real é versionado.

### Atualização automática dos feeds

Na barra lateral, abra **Atualização automática**. Ative ou desative o agendamento,
adicione os horários e escolha frequência diária ou semanal. Para frequência semanal,
selecione os dias em que todos os horários devem ser executados. Use **Salvar** para
aplicar a alteração a toda a instalação. A coleção e o agendamento são compartilhados
entre navegadores e usuários conectados à mesma instalação. Em edições simultâneas,
prevalece o último salvamento confirmado pelo banco.

O backend executa a atualização mesmo com a interface fechada. O agendamento padrão
é diário, às **06:00 e 18:00 em `America/Sao_Paulo`**. O primeiro salvamento grava a
configuração no banco, onde ela permanece após reinicializações.

| Variável | Padrão | Função |
| --- | --- | --- |
| `FEED_SYNC_ENABLED` | `true` | Estado usado até o primeiro salvamento. |
| `FEED_SYNC_TIME` | `06:00,18:00` | Horários iniciais em `HH:MM` (24 horas), separados por vírgula. |
| `FEED_SYNC_TIMEZONE` | `America/Sao_Paulo` | Fuso IANA da instalação, exibido na interface e aplicado aos horários salvos. |

Instalações com `FEED_SYNC_TIME=06:00` no `.env` mantêm esse horário até salvar uma
configuração. Reinicie a API após mudanças no ambiente, como a troca do fuso horário.

O backend lê o agendamento ao iniciar e 30 segundos após cada verificação. Alterações
salvas passam a valer na próxima verificação. Um lote já iniciado pode terminar.
Cada verificação considera o último horário vencido que cai no dia local atual,
inclusive após um salvamento. Com o agendamento padrão, uma API que volta às 19:00
processa os feeds pendentes uma vez com referência às 18:00. Antes do primeiro horário
efetivo do dia, o agendador aguarda esse horário.
Horários vencidos expiram à meia-noite local do dia em que efetivamente caem.

Uma tentativa manual ou automática confirmada a partir do último horário vencido
conta para esse horário, inclusive em caso de erro de download ou de formato. Esses
feeds voltam a ficar elegíveis no próximo horário e podem ser atualizados manualmente
a qualquer momento. Se o processo parar antes de confirmar a transação, o feed fica
pendente e o agendador pode tentar novamente na próxima verificação.

Instâncias ligadas ao mesmo banco devem usar o mesmo fuso e os mesmos valores iniciais
no ambiente. O PostgreSQL coordena o bloqueio por feed. Em fusos com horário de verão,
um horário repetido é considerado na primeira ocorrência e um horário pulado é deslocado pela duração
do avanço do relógio. Se o deslocamento cruzar a meia-noite, o horário passa a contar
para o dia seguinte. Fora da imagem Docker, o Python precisa da base de fusos IANA
disponível via `zoneinfo`.

A API expõe `GET /api/v1/feed-schedule` para consultar e `PUT /api/v1/feed-schedule`
para substituir a configuração. O corpo de `PUT` contém `enabled` (booleano),
`frequency` (`daily` ou `weekly`), `times` (um ou mais horários `HH:MM`) e `weekdays`
(segunda-feira `0` a domingo `6`, lista vazia para `daily`). A resposta inclui
`timezone`. A API ordena e elimina repetições de horários e dias.

## Como executar

Para instalar pela loja comunitária nativa do umbrelOS 2.0.1, veja o
[processo de publicação das imagens](docs/umbrel-store.md).

Para produção no Umbrel, siga o [guia de implantação com Dockge](docs/umbrel.md).
Para o Arcane, veja [Arcane com Git Sync](#arcane-com-git-sync).
Os comandos abaixo usam a configuração de desenvolvimento.

```bash
make env     # cria .env
make up      # sobe db, api e web
make ps      # estado dos serviços
make logs    # logs da API
make down    # derruba a stack
make down-v  # derruba e apaga o banco
```

O `api` espera o `db` ficar saudável, e o `web` espera o `api`. As migrações são aplicadas
no entrypoint da API.

Desenvolvimento local:

```bash
make install   # Poetry e npm
make migrate   # migrações
make run       # API em :8000 com reload
make web       # Vite em :5173
```

## Arcane com Git Sync

Por padrão, o Git Sync do [Arcane](https://getarcane.app/docs/docker/git-sync.html) copia
apenas o arquivo Compose para a pasta do projeto. O `docker-compose.yml` e o
`compose.umbrel.yaml` constroem as imagens a partir de `./backend` e `./frontend`, que não
existem nessa pasta, e o deploy falha. O [`compose.arcane.yaml`](compose.arcane.yaml) é
autônomo. Ele usa as imagens da versão `v0.1.6` publicadas no GHCR, fixadas por digest
(`linux/amd64`), e a mesma topologia do Umbrel. O nginx serve a interface e encaminha
`/api/v1` e `/health` na mesma origem. Só o serviço `web` publica porta. O PostgreSQL fica
em rede interna, e a senha chega ao `db` e à `api` como segredo em `/run/secrets`.

### Configurar o projeto

1. Antes de trocar uma instalação existente, faça um backup lógico do banco, no host, com
   o container do banco em execução. Confira se o `pg_restore --list` lista as tabelas e
   guarde o arquivo fora do servidor.

   ```bash
   umask 077
   BACKUP=$(mktemp ownbrief-XXXXXX.dump)
   docker exec -i ownbrief-db-1 pg_dump -U ownbrief -d ownbrief -Fc > "$BACKUP" &&
     docker exec -i ownbrief-db-1 pg_restore --list < "$BACKUP"
   ```
2. No `.env` do projeto no Arcane, defina a senha do banco. Nunca versione esse arquivo
   nem coloque a senha no repositório. Gere o valor no terminal:

   ```bash
   openssl rand -hex 32
   ```

   | Variável | Padrão | Função |
   | --- | --- | --- |
   | `OWNBRIEF_DB_PASSWORD` | obrigatória | Senha do PostgreSQL, exatamente 64 caracteres hexadecimais minúsculos. |
   | `POSTGRES_USER` | `ownbrief` | Usuário do banco. Use apenas letras, dígitos e `_`. |
   | `POSTGRES_DB` | `ownbrief` | Nome do banco. Use apenas letras, dígitos e `_`. |
   | `OWNBRIEF_PORT` | `3080` | Porta da interface no host. |
   | `OWNBRIEF_BIND_IP` | `0.0.0.0` | IPv4 do host onde a porta é publicada. |
   | `FEED_SYNC_ENABLED`, `FEED_SYNC_TIME`, `FEED_SYNC_TIMEZONE` | ver [Atualização automática](#atualização-automática-dos-feeds) | Agendamento inicial. |

   O Compose lê o `.env` e entrega a senha como arquivo. Ela não aparece nas variáveis de
   ambiente dos containers. Restrinja o acesso administrativo ao Arcane e ao Docker, porque
   ele dá acesso ao segredo.
3. Em **Git Syncs**, cadastre o repositório. Para um repositório público, não é preciso
   autenticação. Crie a sincronização com estes valores:

   | Campo | Valor |
   | --- | --- |
   | Sync Name / Project | `ownbrief`, ou o projeto existente `ownbrief` |
   | Branch | `main` |
   | Compose File Path | `compose.arcane.yaml` |
   | Compose Override File | vazio |
   | Sync Files | desativado |
   | Environment Variables | vazio, use o `.env` do projeto |

   O nome da sincronização vira o nome do projeto no Compose. Com `ownbrief`, o volume é
   `ownbrief_pgdata`, o mesmo do `docker-compose.yml` de desenvolvimento. Mantenha **Sync
   Files** desativado. O arquivo não precisa de outros arquivos do repositório, e copiar
   a raiz traria também os outros arquivos Compose. Ao vincular um projeto existente, o
   Arcane substitui os arquivos dele pelos do repositório e mantém os valores do `.env`.
4. Faça o deploy. A API aguarda o banco, aplica as migrações e inicia. Abra
   `http://ENDERECO_DO_HOST:3080`, ou a porta escolhida. Restrinja o acesso à rede local,
   porque a aplicação não tem login.

Se o deploy indicar `environment variable "OWNBRIEF_DB_PASSWORD" required by secret ... is
not set`, a variável não está no `.env` do projeto. Se a API registrar
`OWNBRIEF_DB_PASSWORD deve ter 64 caracteres hexadecimais minúsculos`, gere o valor de novo
com o comando acima.

### Reaproveitar o banco da configuração de desenvolvimento

O PostgreSQL aplica `POSTGRES_USER`, `POSTGRES_DB` e a senha apenas ao inicializar um volume
vazio. Um volume existente mantém as credenciais com que foi criado, e mudar o `.env` não
altera a senha no banco.

- **Usuário e banco.** O arquivo lê `POSTGRES_USER` e `POSTGRES_DB` do `.env`, com padrão
  `ownbrief`, como o `.env.example`. Se o `.env` antigo continua no projeto, os mesmos
  valores são reaproveitados. Se ele usava outros nomes, mantenha-os.
- **Senha.** A API aceita apenas os 64 caracteres hexadecimais de `OWNBRIEF_DB_PASSWORD`,
  porque monta a URL do banco sem codificação. A senha de desenvolvimento, `ownbrief` no
  `.env.example`, não passa nessa validação. Troque a senha do usuário no banco pela de
  `OWNBRIEF_DB_PASSWORD`.

Para conferir se o volume já existe, rode `docker volume inspect ownbrief_pgdata` no host.
Se existir, o primeiro deploy deixa o `db` saudável e a API reiniciando com
`password authentication failed`. Abra o terminal do container `ownbrief-db-1` pelo Arcane
ou rode no host o comando abaixo. Troque `ownbrief` pelos valores de `POSTGRES_USER` e
`POSTGRES_DB`, se forem outros.

```bash
docker exec -it ownbrief-db-1 psql -U ownbrief -d ownbrief -c '\password ownbrief'
```

Cole o valor de `OWNBRIEF_DB_PASSWORD` nas duas solicitações. A conexão pelo socket local
do container não pede a senha antiga, e o novo valor não aparece no histórico do shell nem
na lista de processos. Depois, faça o redeploy no Arcane. A API conecta e aplica as
migrações pendentes sobre os dados existentes.

O `.env` antigo pode conter `POSTGRES_PASSWORD`, `DATABASE_URL` e `CORS_ORIGINS`. Esse
arquivo Compose ignora essas variáveis. Depois da troca, remova `POSTGRES_PASSWORD` e
`DATABASE_URL`, que guardam a senha antiga. O comando `docker compose down -v` apaga o
volume e os dados.

### Atualizar a versão

Cada versão publicada pelo [workflow de imagens](docs/umbrel-store.md) gera um digest novo
para cada imagem. Para atualizar, troque os dois digests em `compose.arcane.yaml` pelos do
resumo do job e faça commit na branch sincronizada. O Arcane aplica a mudança na próxima
sincronização, conforme a política de redeploy escolhida. Faça um backup antes e confira as
notas de migração em [docs/umbrel.md](docs/umbrel.md).

## Acessando a aplicação

| Recurso     | URL                          |
| ----------- | ---------------------------- |
| Aplicação   | http://localhost:3000        |
| API         | http://localhost:8000        |
| Swagger     | http://localhost:8000/docs   |
| Healthcheck | http://localhost:8000/health |

Na interface, clique em **Adicionar feed**, cole a URL de um feed (por exemplo
`https://hnrss.org/frontpage`) e confirme. O XML é validado na hora e os artigos aparecem
na lista.

## API

A referência completa de rotas, parâmetros e schemas está no Swagger em `/docs`, com o
OpenAPI em `/openapi.json`. Os recursos são `folders`, `feeds`, `articles` e `stats`, sob
`/api/v1`.

<img src="docs/swagger.png" alt="Swagger UI com os endpoints folders, feeds, articles, stats e health" width="100%">

## Migrações

```bash
make migrate              # aplica até head
make migration m="texto"  # cria uma migração
make downgrade            # reverte a última
```

## Testes e qualidade

```bash
make test          # pytest e vitest
make test-backend
make test-frontend
make e2e           # Playwright
make lint
make fmt
```

| Suíte    | Ferramentas              | Números                     |
| -------- | ------------------------ | --------------------------- |
| Backend  | Pytest e pytest-cov      | SQLite e integração com PostgreSQL |
| Frontend | Vitest e Testing Library | 55 testes                   |
| E2E      | Playwright               | 76 cenários                 |

A suíte padrão do backend roda offline, com SQLite em memória por teste. Para incluir
os testes de concorrência e transações do agendamento, aponte `TEST_POSTGRES_URL` para
um banco PostgreSQL descartável com permissão de criar esquemas. Os testes criam e
removem seus próprios esquemas.

```bash
cd backend
TEST_POSTGRES_URL=postgresql+psycopg://usuario:senha@localhost/ownbrief_test poetry run pytest
```

O E2E usa a stack real do Compose com os dados de `scripts/seed-e2e.sql`.

## Integração contínua

Três workflows do GitHub Actions: `backend.yml` roda Ruff e Pytest com cobertura,
`frontend.yml` roda Biome, Vitest e build, e `e2e.yml` sobe o Compose, aplica o seed e roda
o Playwright.
