# RSS News Aggregator — Projeto Final C216

Agregador de notícias RSS/Atom: você cadastra feeds, o backend baixa e normaliza os
itens, e eles ficam organizados em pastas, com estado de leitura e favoritos.

**Estado atual:** backend completo e testado. O frontend será implementado em etapa
posterior (por isso o Docker Compose ainda sobe apenas `db` e `api`).

## Objetivo e tema

Centralizar a leitura de várias fontes de notícias em um único lugar. O domínio foi
escolhido por ter regra de negócio real — ingestão de XML de terceiros, desduplicação
por identificador do publisher, falhas de rede parciais e contadores agregados — e não
apenas CRUD.

## Funcionalidades

- Cadastro de feeds por URL, com download e validação do XML antes de persistir
- Ingestão automática dos itens, com desduplicação por `guid` (ou link, quando ausente)
- Organização de feeds em pastas, com contadores de feeds e de não lidos
- Sincronização de um feed ou de todos, isolada por feed: a falha de um não interrompe os demais
- Estado de cada feed: última sincronização bem-sucedida e último erro
- Artigos com filtros por feed, pasta, lido, favorito, busca textual e período de publicação, com paginação
- Leitura com autor e conteúdo completo quando o feed publica `content`/`content:encoded`
- Marcar como lido/não lido e favorito, individualmente ou em lote (por feed, pasta ou ids)
- Estatísticas para dashboard: totais, não lidos, favoritos, feeds em erro e último sync
- Healthcheck que verifica o banco de dados, não só o processo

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
| Testes | Pytest + pytest-cov |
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
├── .github/workflows/backend.yml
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
| `POSTGRES_USER` | sim | `rss` | inicialização do container |
| `POSTGRES_PASSWORD` | sim | `rss` | inicialização do container |
| `POSTGRES_DB` | sim | `rss` | inicialização do container |
| `API_V1_PREFIX` | não | `/api/v1` | prefixo dos routers |
| `FEED_FETCH_TIMEOUT` | não | `10` | timeout por feed, em segundos |
| `LOG_LEVEL` | não | `INFO` | nível de log da API |

`DATABASE_URL` e `CORS_ORIGINS` não têm valor padrão no código: sem elas a aplicação
falha no boot, por decisão deliberada. Em execução local use `localhost`; dentro do
Compose o serviço `api` recebe a URL com host `db`, definida no `docker-compose.yml`.

## Como executar

```bash
make env        # cria .env a partir de .env.example
make up         # sobe db + api (aplica migrações no start)
make ps         # estado dos serviços
make logs       # logs da API
make down       # derruba a stack (preserva os dados)
make down-v     # derruba e apaga o volume do banco
```

Acesso:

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
make install    # cria o ambiente Poetry com Python 3.12 e instala dependências
make migrate    # aplica migrações
make run        # uvicorn com reload em :8000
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
make test    # pytest
make cov     # pytest com cobertura
make lint    # ruff check + ruff format --check
make fmt     # corrige e formata
```

- 58 testes, cobertura de 96% (`app/services` e `app/api` acima de 90%)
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
- **Frontend ainda não implementado**: as funcionalidades acima são acessíveis via API e
  documentação interativa.

## Documentação adicional

- [`docs/frontend.md`](docs/frontend.md) — plano de implementação do frontend: stack,
  rotas, componentes, estados, tokens e fases com critério de aceite.

## Vídeo demonstrativo

<!-- Substituir pelo link do vídeo antes da entrega -->
Ainda não gravado. O link será adicionado aqui e na entrega do Microsoft Teams.

## Entrega

- Desenvolvimento na branch `projeto-final`, com PR aberto para `main` (sem merge)
- Prazo: 28/11/2026, pela atividade do Microsoft Teams
