# Ownbrief — Projeto Final C216

Ownbrief (*own* + *brief*) é um agregador de notícias RSS/Atom: você cadastra feeds, o
backend baixa e normaliza os itens, e eles ficam organizados em pastas, com estado de
leitura e favoritos — as suas fontes, em um só lugar.

**Estado atual:** aplicação completa — backend, frontend e os dois testados, tudo
executável por `docker compose up` (`db`, `api` e `web`).

## Objetivo e tema

Centralizar a leitura de várias fontes de notícias em um único lugar. O domínio foi
escolhido por ter regra de negócio real — ingestão de XML de terceiros, desduplicação
por identificador do publisher, falhas de rede parciais e contadores agregados — e não
apenas CRUD.

## Funcionalidades

- Cadastro de feeds por URL, com download e validação do XML antes de persistir
- Ingestão automática dos itens, com desduplicação por `guid` (ou link, quando ausente)
- Organização de feeds em pastas, com contadores de feeds e de não lidos
- Exclusão de feed com confirmação, removendo em cascata os artigos dele
- Sincronização de um feed ou de todos, isolada por feed: a falha de um não interrompe os demais
- Estado de cada feed: última sincronização bem-sucedida e último erro
- Artigos com filtros por feed, pasta, lido, favorito, busca textual e período de publicação, com paginação
- Leitura com autor e conteúdo completo quando o feed publica `content`/`content:encoded`
- Marcar como lido/não lido e favorito, individualmente ou em lote (por feed, pasta ou ids)
- Estatísticas para dashboard: totais, não lidos, favoritos, feeds em erro e último sync
- Healthcheck que verifica o banco de dados, não só o processo
- Interface web de três painéis (filtros/feeds, lista e leitor), com buscar, atalhos
  de teclado (`j`/`k`, `m`, `s`, `⌘K`), favoritos, tema de leitura ajustável e responsivo

## Identidade

**ownbrief** — de *own* (seu) + *brief* (resumo): as suas fontes em um único briefing.

| Elemento | Definição |
| --- | --- |
| Marca | três barras que encurtam como um resumo; a última em lima, o "sinal" de algo novo |
| Cores | índigo `#4F46E5` (ação e seleção) e lima `#C6F24E` (destaque pontual) |
| Tipografia | Inter Variable na interface; wordmark minúsculo com tracking fechado |
| Assinatura | "seus sites, num só lugar" (traduzida em EN/ES) |
| Tom | direto e calmo: rótulos curtos, sem jargão |
| Aplicação | wordmark na sidebar, favicon em `frontend/public/favicon.svg`, título e meta tags em `index.html`, cores em `styles/tokens.css` |

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Linguagem | Python 3.12 |
| API | FastAPI + Uvicorn |
| Persistência | PostgreSQL 16, SQLAlchemy 2 (síncrono) |
| Migrações | Alembic |
| Dependências | Poetry |
| HTTP (ingestão) | httpx |
| Parser de feeds | feedparser |
| Validação | Pydantic v2 + pydantic-settings |
| Frontend | React 18 + TypeScript + Vite |
| Estilo | CSS Modules + design tokens em custom properties |
| Testes de UI | Vitest + Testing Library |
| Testes E2E | Playwright (Chromium) |
| Servidor do frontend | nginx (build estático) |
| Testes de API | Pytest + pytest-cov |
| Lint/formatação | Ruff |
| Infra | Docker + Docker Compose |
| CI | GitHub Actions |

## Estrutura

```text
.
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # rotas: folders, feeds, articles, stats
│   │   ├── core/               # settings, database, tratamento de erros
│   │   ├── models/             # tabelas SQLAlchemy
│   │   ├── schemas/            # contratos Pydantic
│   │   ├── repositories/       # acesso a dados (sem commit)
│   │   ├── services/           # regras de negócio e transações
│   │   └── main.py
│   ├── alembic/versions/       # migrações versionadas
│   ├── tests/                  # suíte offline
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/{api,hooks,components,pages,lib,styles}
│   ├── public/favicon.svg    # marca Ownbrief
│   ├── e2e/                  # Playwright
│   ├── Dockerfile            # node build → nginx
│   └── package.json
├── scripts/seed-e2e.sql      # dados determinísticos para o E2E
├── .github/workflows/{backend,frontend,e2e}.yml
├── docker-compose.yml
├── Makefile
└── .env.example
```

Fluxo de camadas: `endpoint → service → repository → model`.
Endpoint não abre query; repositório não conhece HTTP; o service é dono da transação
(commit/rollback), o repositório apenas consulta e faz `flush`.

## Pré-requisitos

- Docker e Docker Compose
- Python 3.12 e Poetry 2.x (para rodar localmente e executar os testes)

## Variáveis de ambiente

Copie `.env.example` para `.env` (`make env` faz isso).

| Variável | Obrigatória | Padrão | Uso |
| --- | --- | --- | --- |
| `DATABASE_URL` | sim | — | conexão SQLAlchemy |
| `CORS_ORIGINS` | sim | — | origens liberadas, separadas por vírgula |
| `POSTGRES_USER` | sim | `ownbrief` | inicialização do container |
| `POSTGRES_PASSWORD` | sim | `ownbrief` | inicialização do container |
| `POSTGRES_DB` | sim | `ownbrief` | inicialização do container |
| `API_V1_PREFIX` | não | `/api/v1` | prefixo dos routers |
| `FEED_FETCH_TIMEOUT` | não | `10` | timeout por feed, em segundos |
| `LOG_LEVEL` | não | `INFO` | nível de log da API |
| `VITE_API_URL` | não | `http://localhost:8000` | URL da API embutida no build do frontend; é build arg do Compose, não vai no `.env` |

`DATABASE_URL` e `CORS_ORIGINS` não têm valor padrão no código: sem elas a aplicação
falha no boot, por decisão deliberada. Em execução local use `localhost`; dentro do
Compose o serviço `api` recebe a URL com host `db`, definida no `docker-compose.yml`.

## Como executar

```bash
make env        # cria .env a partir de .env.example
make up         # sobe db + api + web (aplica migrações no start)
make ps         # estado dos serviços
make logs       # logs da API
make down       # derruba a stack (preserva os dados)
make down-v     # derruba e apaga o volume do banco
```

Acesso:

- Aplicação: http://localhost:3000
- API: http://localhost:8000
- Documentação interativa: http://localhost:8000/docs
- Healthcheck: http://localhost:8000/health
- Estatísticas: http://localhost:8000/api/v1/stats

Teste rápido pela documentação:

1. `POST /api/v1/folders` com `{"name": "Tecnologia"}`
2. `POST /api/v1/feeds` com `{"url": "https://hnrss.org/frontpage"}`
3. `GET /api/v1/articles` — os itens já vêm ingeridos e normalizados

### Desenvolvimento local

```bash
make install    # Poetry (Python 3.12) + npm (frontend)
make migrate    # aplica migrações
make run        # uvicorn com reload em :8000
make web        # Vite em :5173, falando com a API em :8000
```

A alteração de código exige rebuild quando a API roda em container:

```bash
docker compose up -d --build api
```

A imagem não usa bind mount: o container sempre executa o código da última build.

## Migrações

```bash
make migrate                # alembic upgrade head
make migration m="texto"    # nova migração autogerada (revisar antes de aplicar)
make downgrade              # reverte a última
```

Histórico atual:

| Revisão | Conteúdo |
| --- | --- |
| `0001_create_folders` | tabela `folders` |
| `0002_create_feeds` | tabela `feeds` + FK para pastas |
| `0003_create_articles` | tabela `articles` + FK para feeds + índices |
| `0004_add_article_author_content` | colunas `author` e `content` em `articles` |

A API aplica `alembic upgrade head` no entrypoint do container. `alembic check` não
aponta divergência entre os models e o banco.

## Testes e qualidade

```bash
make test          # pytest + vitest
make test-backend  # pytest
make test-frontend # vitest
make e2e           # Playwright contra a stack do Compose
make cov           # pytest com cobertura
make lint          # ruff + biome
make fmt           # corrige e formata os dois lados
```

- Backend: 60 testes, cobertura de 96% (`app/services` e `app/api` acima de 90%)
- Frontend: 32 testes de componente/lógica (Vitest + Testing Library)
- E2E: 27 cenários Playwright cobrindo shell, filtros, leitura, gestão e responsivo
- A suíte roda **100% offline**: o único ponto que toca rede é `fetch_feed_bytes`, substituído
  nos testes; o banco é SQLite em memória, criado e descartado por teste
- CI: `.github/workflows/backend.yml` roda lint, formatação e testes em push e pull request,
  filtrando por `backend/**`

## Integração contínua

O workflow `backend` executa `ruff check`, `ruff format --check` e `pytest --cov` em
Python 3.12, com cache do Poetry por `poetry.lock`. Roda em pull requests para `main` e
em pushes para `main` e `projeto-final`.

## Contrato de erro

Todas as respostas de erro têm o mesmo formato:

```json
{ "detail": "Folder not found" }
```

Erros de validação acrescentam a lista de campos:

```json
{
  "detail": "Validation failed",
  "errors": [{ "field": "body.name", "message": "String should have at least 1 character" }]
}
```

Códigos usados: `400` documento que não é RSS/Atom, `404` recurso inexistente,
`409` conflito (URL de feed ou nome de pasta duplicado), `422` payload inválido,
`503` banco indisponível.

## Limitações conhecidas

- **Sem autenticação**: a API é aberta, por escopo do projeto.
- **`POST /feeds` busca qualquer URL**: não há allowlist, então a API poderia ser usada
  para acessar endereços internos (SSRF). Aceitável no contexto acadêmico, documentado aqui.
- **Sincronização sequencial**: `POST /feeds/sync` percorre os feeds um a um; com poucas
  dezenas é suficiente, mas não escala para milhares.
- **Busca textual usa `ILIKE`**: não há índice de texto; funciona bem no volume atual,
  mas degrada com muitos registros.
- **E2E depende de dados semeados**: `scripts/seed-e2e.sql` cria 80 artigos determinísticos;
  no CI o workflow roda esse seed antes do Playwright.
- **Idiomas e tema limitados**: a interface fala PT-BR, EN e ES (detectados do navegador, com
  troca manual no header) e tem tema claro/escuro persistido; o conteúdo dos artigos nunca é
  traduzido.

## Vídeo demonstrativo

<!-- Substituir pelo link do vídeo antes da entrega -->
Ainda não gravado. O link será adicionado aqui e na entrega do Microsoft Teams.

## Entrega

- Desenvolvimento na branch `projeto-final`, com PR aberto para `main` (sem merge)
- Prazo: 28/11/2026, pela atividade do Microsoft Teams
