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

### Atualização diária dos feeds

O backend atualiza a coleção compartilhada de feeds todos os dias às **06:00 e às 18:00
em `America/Sao_Paulo`**, mesmo sem a interface aberta. Usa o mesmo download, parser
e armazenamento da atualização manual.

| Variável | Padrão | Função |
| --- | --- | --- |
| `FEED_SYNC_ENABLED` | `true` | Use `false` para desativar o agendamento. |
| `FEED_SYNC_TIME` | `06:00,18:00` | Um ou mais horários locais em `HH:MM` (24 horas), separados por vírgula. |
| `FEED_SYNC_TIMEZONE` | `America/Sao_Paulo` | Nome de fuso da base IANA, como `UTC`. |

Em instalações com `FEED_SYNC_TIME=06:00` no `.env`, esse valor continua agendando
uma atualização por dia. Para adotar os dois horários, use `FEED_SYNC_TIME=06:00,18:00`
ou remova a variável para usar o padrão. Reinicie a API após editar a configuração.

O backend verifica o agendamento ao iniciar e 30 segundos após cada verificação.
Ao retomar, considera apenas o último horário vencido do dia local. Por exemplo,
se voltar às 19:00 após perder os dois horários, processa os feeds pendentes uma vez,
com referência às 18:00. Antes do primeiro horário efetivo do dia, aguarda esse horário.
Horários vencidos expiram à meia-noite local do dia em que efetivamente caem.

Uma tentativa manual ou automática confirmada a partir do último horário vencido
conta para esse horário, inclusive em caso de erro de download ou de formato. Esses
feeds voltam a ficar elegíveis no próximo horário e podem ser atualizados manualmente
a qualquer momento. Se o processo parar antes de confirmar a transação, o feed fica
pendente e o agendador pode tentar novamente na próxima verificação.

Instâncias ligadas ao mesmo banco devem usar os mesmos horários e fuso. O PostgreSQL
coordena o bloqueio por feed. Em fusos com horário de verão, um horário repetido é
considerado na primeira ocorrência, e um horário pulado é deslocado pela duração
do avanço do relógio. Se o deslocamento cruzar a meia-noite, o horário passa a contar
para o dia seguinte. Fora da imagem Docker, o Python precisa da base de fusos IANA
disponível via `zoneinfo`.

## Como executar

Para instalar pela loja comunitária nativa do umbrelOS 2.0.1, veja o
[processo de publicação das imagens](docs/umbrel-store.md).

Para produção no Umbrel, siga o [guia de implantação com Dockge](docs/umbrel.md).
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
| E2E      | Playwright               | 53 cenários                 |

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
