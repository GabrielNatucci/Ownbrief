# AGENTS.md — Projeto Final C216 (RSS News Aggregator)

## 🎯 Objetivo

Aplicação **full-stack** de agregação de notícias RSS/Atom: backend Python/FastAPI com PostgreSQL + SQLAlchemy + Alembic, frontend React (Typescript) com Vite, tudo executável por Docker Compose, com testes em Pytest (backend), Vitest (frontend), Playwright (E2E) e CI no GitHub Actions.

**Contexto da disciplina:** nota do Projeto Final = 40% da nota final; entrega até **28/11/2026** via atividade no Microsoft Teams; desenvolvimento obrigatório na branch **`projeto-final`** com PR aberto para `main` **sem merge**; vídeo demonstrativo de 5–10 min obrigatório.

**Em escopo:** CRUD de pastas, feeds e artigos; ingestão/sincronização RSS; desduplicação; leitura/favorito; contadores agregados; interface com estados de carregamento/sucesso/erro; migrações; testes; Docker; CI.

**Fora de escopo (não exigido pelo enunciado):** autenticação/JWT, multiusuário, deploy em nuvem, filas, cache, microsserviços adicionais, agendador em background.

---

## 🧭 Stack e decisões técnicas

Decisões que fecham ambiguidades. **Não troque uma linha sem atualizar esta tabela** — a consistência vale mais que a preferência individual.

| Tema                 | Decisão                                                                   | Motivo                                                                             |
| -------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Backend              | FastAPI + Uvicorn, Python 3.12                                            | Exigido                                                                            |
| ORM                  | SQLAlchemy 2.x, **síncrono** (`Session`)                                  | Menos complexidade; Alembic e testes triviais                                      |
| Driver               | `psycopg[binary]` (`postgresql+psycopg://`)                               | Suportado no SQLAlchemy 2                                                          |
| Dependências         | **Poetry** (`pyproject.toml` + `poetry.lock` versionado)                  | Poetry está na stack central protegida do enunciado                                |
| Migrações            | Alembic, autogenerate revisado à mão                                      | Exigido                                                                            |
| PK                   | **UUID v4** com `sqlalchemy.Uuid` (default `uuid4` em Python)             | Não enumerável; portável para SQLite nos testes                                    |
| Validação            | Pydantic v2 + `pydantic-settings`                                         | Exigido (validação de dados)                                                       |
| Fetch HTTP (backend) | `httpx.Client` com timeout explícito                                      | —                                                                                  |
| Parser               | `feedparser` recebendo **bytes**                                          | `feedparser` 6 exige bytes para encoding correto                                   |
| Frontend             | **React 18 + JavaScript (JSX) + Vite**                                    | Exigido; TypeScript é permitido, mas JS é o padrão da disciplina                   |
| Roteamento           | `react-router-dom`                                                        | —                                                                                  |
| Dados no front       | `fetch` em `src/api/*` + hooks próprios (`useState`/`useEffect`)          | Sem biblioteca de cache/estado extra: nada além do que foi trabalhado nas práticas |
| Estilo               | CSS puro + CSS Modules                                                    | Sem framework de UI                                                                |
| Lint/format          | **Ruff** (backend) e **Biome** (frontend)                                 | Ambos na stack central; CI roda `check`                                            |
| Testes               | `pytest` (backend), Vitest + Testing Library (frontend), Playwright (E2E) | Exigidos                                                                           |
| Portas               | API `8000`, front `3000` (Compose) / `5173` (dev), Postgres `5432`        | —                                                                                  |

**Regra de camadas no backend (obrigatória):** `endpoints → services → repositories → models`.
Endpoint não abre query; repositório não conhece HTTP; service não conhece `Request`/`Response`.

---

## 🏗️ 1. Arquitetura e estrutura de pastas

Monorepo com `backend/` e `frontend/`; infraestrutura na raiz.

```text
.
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   │   ├── endpoints/{folders,feeds,articles}.py
│   │   │   └── router.py
│   │   ├── core/{config.py,database.py}
│   │   ├── models/{folder,feed,article}.py
│   │   ├── schemas/{folder,feed,article}.py
│   │   ├── repositories/{folder,feed,article}_repository.py
│   │   ├── services/{rss_service,feed_service,article_service}.py
│   │   ├── __init__.py
│   │   └── main.py              # create_app(), CORS, /health, include_router
│   ├── alembic/{versions,env.py}
│   ├── tests/
│   │   ├── fixtures/sample_feed.xml
│   │   ├── conftest.py
│   │   ├── test_folders.py
│   │   ├── test_feeds.py
│   │   ├── test_articles.py
│   │   └── test_rss_service.py
│   ├── alembic.ini
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── poetry.lock
├── frontend/
│   ├── src/
│   │   ├── api/{client,folders,feeds,articles}.js
│   │   ├── components/{Layout,ArticleList,ArticleCard,FeedList,FolderPicker,Toast,EmptyState,ErrorState,Skeleton}.jsx
│   │   ├── hooks/{useArticles,useFeeds,useFolders,useDebounce}.js
│   │   ├── pages/{InboxPage,FeedPage,FavoritesPage,FeedManagerPage,FolderManagerPage,NotFoundPage}.jsx
│   │   ├── lib/format.js
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── e2e/{aggregator.spec.js,playwright.config.js}
│   ├── Dockerfile               # multi-stage: node build → nginx
│   ├── nginx.conf
│   ├── biome.json
│   ├── vite.config.js
│   └── package.json
├── .github/workflows/{backend.yml,frontend.yml,e2e.yml}
├── docker-compose.yml
├── .env.example
├── Makefile
├── README.md
└── AGENTS.md
```

---

## 🗄️ 2. Modelagem do banco (PostgreSQL + SQLAlchemy)

Convenções: `created_at` é `timestamptz NOT NULL DEFAULT now()` em todas as tabelas; `snake_case`; FKs com `ondelete` explícito.

### `folders`

| Coluna       | Tipo         | Restrições           |
| ------------ | ------------ | -------------------- |
| `id`         | UUID         | PK, default `uuid4`  |
| `name`       | String(100)  | NOT NULL, **UNIQUE** |
| `created_at` | DateTime(tz) | NOT NULL             |

### `feeds`

| Coluna           | Tipo         | Restrições                                             |
| ---------------- | ------------ | ------------------------------------------------------ |
| `id`             | UUID         | PK, default `uuid4`                                    |
| `title`          | String(200)  | NOT NULL                                               |
| `url`            | String(2048) | NOT NULL, **UNIQUE**                                   |
| `site_url`       | String(2048) | NULL                                                   |
| `description`    | Text         | NULL                                                   |
| `folder_id`      | UUID         | FK → `folders.id` `ON DELETE SET NULL`, NULL           |
| `last_synced_at` | DateTime(tz) | NULL — só em sincronização **bem-sucedida**            |
| `last_error`     | Text         | NULL — última falha de sync (limpo no próximo sucesso) |
| `created_at`     | DateTime(tz) | NOT NULL                                               |

Índice: `ix_feeds_folder_id`.

### `articles`

| Coluna         | Tipo         | Restrições                                                |
| -------------- | ------------ | --------------------------------------------------------- |
| `id`           | UUID         | PK, default `uuid4`                                       |
| `feed_id`      | UUID         | FK → `feeds.id` `ON DELETE CASCADE`, NOT NULL             |
| `title`        | String(500)  | NOT NULL                                                  |
| `link`         | String(2048) | NOT NULL                                                  |
| `guid`         | String(512)  | NOT NULL — `<guid>`/`<id>` do XML ou `link` como fallback |
| `description`  | Text         | NULL                                                      |
| `published_at` | DateTime(tz) | NOT NULL — `now()` se o item não trouxer data             |
| `is_read`      | Boolean      | NOT NULL, default `false`                                 |
| `is_favorite`  | Boolean      | NOT NULL, default `false`                                 |
| `created_at`   | DateTime(tz) | NOT NULL                                                  |

Restrições e índices:

- `UNIQUE (feed_id, guid)` — desduplicação **por feed** (o mesmo artigo pode existir em feeds distintos).
- `ix_articles_feed_id_read` em `(feed_id, is_read)`.
- `ix_articles_published_at` em `(published_at DESC)`.
- `ix_articles_is_favorite` em `(is_favorite)`.

> Deletar feed remove seus artigos (`CASCADE`). Deletar pasta **não** remove feeds: eles ficam sem pasta.

---

## 🔌 3. API REST (backend)

Prefixo: `/api/v1`. `GET /health` fora do prefixo.

### Pastas — `/api/v1/folders`

| Método | Rota    | Descrição                                       | Sucesso | Erros                   |
| ------ | ------- | ----------------------------------------------- | ------- | ----------------------- |
| GET    | `/`     | Lista pastas com `feeds_count` e `unread_count` | 200     | —                       |
| POST   | `/`     | Cria pasta (`{"name": str}`)                    | 201     | 409 nome duplicado, 422 |
| PATCH  | `/{id}` | Renomeia                                        | 200     | 404, 409, 422           |
| DELETE | `/{id}` | Remove (feeds ficam sem pasta)                  | 204     | 404                     |

### Feeds — `/api/v1/feeds`

| Método | Rota         | Descrição                                                                        | Sucesso | Erros                                                    |
| ------ | ------------ | -------------------------------------------------------------------------------- | ------- | -------------------------------------------------------- |
| GET    | `/`          | Lista feeds; filtro `?folder_id=`                                                | 200     | —                                                        |
| GET    | `/{id}`      | Detalhe                                                                          | 200     | 404                                                      |
| POST   | `/`          | Cadastra por URL: fetch, valida XML, extrai metadados e ingere os itens iniciais | 201     | 400 XML inválido/inacessível, 409 URL já cadastrada, 422 |
| PATCH  | `/{id}`      | Atualiza `title` e/ou move de pasta                                              | 200     | 404, 422                                                 |
| DELETE | `/{id}`      | Remove feed e seus artigos                                                       | 204     | 404                                                      |
| POST   | `/sync`      | Sincroniza **todos** os feeds                                                    | 200     | —                                                        |
| POST   | `/{id}/sync` | Sincroniza um feed                                                               | 200     | 404, 400 XML inválido                                    |

> **Ordem de rotas:** declare `POST /sync` **antes** de `/{id}/sync` e `GET /` antes de `/{id}`, para não serem capturados por path param.

### Artigos — `/api/v1/articles`

| Método | Rota             | Descrição                                                    | Sucesso | Erros    |
| ------ | ---------------- | ------------------------------------------------------------ | ------- | -------- |
| GET    | `/`              | Lista com filtros e paginação                                | 200     | 422      |
| GET    | `/{id}`          | Detalhe                                                      | 200     | 404      |
| PATCH  | `/{id}/read`     | Define `is_read` (`{"is_read": bool}`)                       | 200     | 404, 422 |
| PATCH  | `/{id}/favorite` | Define `is_favorite` (`{"is_favorite": bool}`)               | 200     | 404, 422 |
| POST   | `/read-all`      | Marca como lidos por `feed_id`, `folder_id` ou `article_ids` | 200     | 422      |

**Filtros de `GET /articles`:** `feed_id`, `folder_id`, `is_read`, `is_favorite`, `q` (case-insensitive em `title` e `description`), `limit` (default 50, máx 200), `offset` (default 0). Ordenação fixa: `published_at DESC, created_at DESC`.

**Contrato de `POST /read-all`:**

```json
{ "feed_id": "uuid|null", "folder_id": "uuid|null", "article_ids": ["uuid"] }
```

Sem filtro e sem `article_ids` → 422 (nunca "marcar tudo" implicitamente). Resposta: `{"updated": int}`.

**Contrato de sync:** `{"synced": int, "failed": int, "new_articles": int}` (sync individual inclui `"error": str|null`).

---

## ⚙️ 4. Regras de negócio e parser

### Ingestão e desduplicação (`rss_service.py`)

1. `fetch_feed_bytes(url: str) -> bytes` — **seam de teste obrigatório**: única função que toca a rede. Usa `httpx` com `timeout=settings.FEED_FETCH_TIMEOUT`s, segue redirects, exige status 2xx.
2. `parse_feed(content: bytes) -> dict` — `feedparser.parse(content)`; inválido se `bozo` estiver setado **e** `entries` estiver vazio.
3. `guid` = `entry.get("id") or entry.get("guid") or entry["link"]`, com `.strip()`. Sem nenhum dos três, o item é descartado.
4. Desduplicação por `(feed_id, guid)`: consulte os GUIDs existentes do feed em **uma** query (`SELECT guid ... WHERE feed_id = :id AND guid IN (...)`) e grave só os inéditos. A constraint `UNIQUE (feed_id, guid)` é a garantia final — trate `IntegrityError` como duplicata ignorada, nunca como 500.
5. `published_at` = `published_parsed`/`updated_parsed` em UTC; ausente → `now(UTC)`.
6. `title`, `description` e `site_url` vêm do XML na criação; alterações posteriores só via `PATCH`.

### Sincronização e falhas

- `POST /feeds/sync` é **isolado por feed**: a falha de um não interrompe os demais; cada falha grava `last_error` e conta em `failed`.
- Sucesso zera `last_error` e atualiza `last_synced_at`.
- URL sem XML RSS/Atom válido ou inacessível em `POST /feeds` → **400** com `detail` legível e **nenhum** registro persistido.
- Timeout/4xx/5xx do servidor de origem durante sync → grava `last_error`, responde 200 com a contagem em `failed` (o feed permanece e pode ser ressincronizado).
- Nenhuma exceção de rede pode escapar como 500.

### Contadores

- `unread_count` por feed e por pasta em **uma query agregada** (join + `GROUP BY`), nunca N+1 e nunca loop em Python.
- Use `func.sum(case((~Article.is_read, 1), else_=0))` em vez de `count(...) FILTER (...)`: funciona igual em PostgreSQL e SQLite.

### Paginação

- Toda listagem é paginada. Proibido `SELECT` sem limite.
- `GET /articles` emite no máximo 2 queries.

---

## 🖥️ 5. Frontend (React + Vite)

Requisito do enunciado: formulários, listagens, consumo HTTP e **estados de carregamento, sucesso e erro**. Também é requisito oferecer mais que cadastro e listagem.

### Telas

| Rota           | Tela             | Conteúdo                                                                                            |
| -------------- | ---------------- | --------------------------------------------------------------------------------------------------- |
| `/`            | Inbox            | Lista de artigos com filtros (não lidos / favoritos / busca), ações de leitura e favorito           |
| `/folders/:id` | Pasta            | Artigos da pasta, contadores, "marcar todos como lidos"                                             |
| `/feeds/:id`   | Feed             | Artigos do feed + botão de sincronizar                                                              |
| `/feeds`       | Gerenciar feeds  | Formulário de cadastro por URL, listagem com `last_synced_at`/`last_error`, mover de pasta, excluir |
| `/folders`     | Gerenciar pastas | Criar, renomear, excluir                                                                            |
| `/favorites`   | Favoritos        | Artigos com `is_favorite`                                                                           |
| `*`            | 404              | —                                                                                                   |

### Regras de UI

- `src/api/client.js` expõe `request(path, options)` que lê `import.meta.env.VITE_API_URL`, serializa JSON e converte `{detail}` de erro em `Error` com mensagem exibível.
- Todo consumo de API passa por um hook (`useArticles`, `useFeeds`, `useFolders`) que devolve `{ data, loading, error, reload }`.
- **Três estados sempre visíveis:** `Skeleton` durante `loading`; `EmptyState` com ação quando a lista vem vazia; `ErrorState` com botão "Tentar novamente" quando falha.
- Ações de escrita (`criar pasta/feed`, `excluir`, `sincronizar`) desabilitam o botão enquanto pendentes e mostram `Toast` de sucesso **ou** de erro com o `detail` do backend.
- Toggle de `is_read`/`is_favorite` é otimista, com rollback e toast em caso de erro.
- Busca com debounce de 300 ms; filtros refletidos na URL (`useSearchParams`) para permitir recarregar sem perder estado.
- Exclusão de feed/pasta pede confirmação explícita.
- Texto de artigo sempre renderizado como texto (nunca `dangerouslySetInnerHTML`); `description` passa por strip de tags no `format.js`.
- Acessibilidade mínima: `label` em todos os inputs, `aria-live` nos toasts, foco visível, contraste AA.

> Layout, hierarquia visual e espaçamento são definidos com o agente de design na implementação; este documento fixa apenas comportamento e estrutura.

---

## 🔧 6. Infraestrutura e ambiente

### Docker Compose (raiz) — três serviços

| Serviço | Imagem/base                                   | Porta | Notas                                                                                          |
| ------- | --------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------- |
| `db`    | `postgres:16-alpine`                          | 5432  | volume nomeado `pgdata`, `healthcheck` com `pg_isready`                                        |
| `api`   | `python:3.12-slim`                            | 8000  | roda `alembic upgrade head` no entrypoint e então `uvicorn`; `depends_on: db: service_healthy` |
| `web`   | multi-stage `node:20-alpine` → `nginx:alpine` | 3000  | build de `frontend/` com `VITE_API_URL` como build arg                                         |

- Frontend em dev: `npm run dev` na porta `5173`.
- Healthcheck da API: `GET /health`.

### Variáveis de ambiente

`.env` (git-ignored) espelhado em `.env.example` com valores fictícios.

| Variável                                              | Default                                       | Uso                                                            |
| ----------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `rss` / `rss` / `rss`                         | Inicialização do container                                     |
| `DATABASE_URL`                                        | `postgresql+psycopg://rss:rss@db:5432/rss`    | SQLAlchemy                                                     |
| `API_V1_PREFIX`                                       | `/api/v1`                                     | Prefixo do router                                              |
| `FEED_FETCH_TIMEOUT`                                  | `10`                                          | Timeout (s) do httpx por feed                                  |
| `CORS_ORIGINS`                                        | `http://localhost:3000,http://localhost:5173` | Lista separada por vírgula; métodos `GET, POST, PATCH, DELETE` |
| `VITE_API_URL`                                        | `http://localhost:8000`                       | Base da API no frontend                                        |
| `LOG_LEVEL`                                           | `INFO`                                        | Logging                                                        |

---

## 🛠️ 7. Comandos (Makefile na raiz)

```bash
make install        # poetry install (backend) + npm ci (frontend)
make up             # docker compose up -d --build
make down           # docker compose down
make logs           # docker compose logs -f api web
make ps             # docker compose ps

make run            # backend local: poetry run uvicorn app.main:app --reload
make web            # frontend local: npm run dev --prefix frontend

make migrate        # poetry run alembic upgrade head
make migration m="" # poetry run alembic revision --autogenerate -m "$(m)"
make downgrade      # poetry run alembic downgrade -1

make test           # test-backend + test-frontend
make test-backend   # poetry run pytest -q
make test-frontend  # npm test --prefix frontend
make e2e            # docker compose up -d --build && npx playwright test (em frontend/)
make cov            # poetry run pytest --cov=app --cov-report=term-missing

make lint           # lint-backend + lint-frontend
make fmt            # ruff format . e biome format --write
```

---

## 🧪 8. Testes e CI

### Backend (Pytest) — 100% offline

- **Offline obrigatório:** nenhum teste abre socket. Rede só via monkeypatch de `rss_service.fetch_feed_bytes`.
- `tests/fixtures/sample_feed.xml` com 3 itens: um com `<guid>`, um sem `<guid>` (fallback para `link`) e um duplicado do primeiro.
- `conftest.py`: engine SQLite in-memory (`StaticPool`), `Base.metadata.create_all`, sessão por teste, `client` com `httpx.ASGITransport` e override de `get_db`.
- Casos mínimos:
  - unitário — desduplicação: 1ª sync insere N, 2ª sync do mesmo XML insere 0;
  - unitário — item sem `guid` e sem `link` é descartado;
  - unitário — XML inválido vira 400 no endpoint;
  - integração — `POST /feeds` (201 / 409 URL repetida / 400 XML inválido);
  - integração — `GET /articles` com `is_read`, `q` e paginação;
  - integração — `PATCH /articles/{id}/read` e `POST /articles/read-all`;
  - integração — `DELETE /feeds/{id}` remove artigos em cascata;
  - integração — `GET /folders` com `unread_count` correto.
- Meta: `--cov=app` ≥ 80% em `app/services` e `app/api`.

### Frontend (Vitest + Testing Library)

- `ArticleList` renderiza skeleton, depois itens; `EmptyState` quando vazio; `ErrorState` quando `fetch` rejeita.
- Toggle de leitura chama `PATCH /articles/{id}/read` uma vez e atualiza a UI.
- `FeedManagerPage`: validação de URL vazia e exibição do `detail` do backend em 400/409.
- Mock de `fetch` com `vi.stubGlobal`; nenhuma chamada real.

### E2E (Playwright) — persistência real

Fluxo único e obrigatório (`e2e/aggregator.spec.js`), contra a stack do Compose:

1. cria pasta "Tecnologia";
2. cadastra um feed servido por uma rota mock local (servidor estático Node no próprio teste, **não** a internet);
3. vê os artigos na inbox, marca um como lido e outro como favorito;
4. recarrega a página e confirma que os estados persistiram;
5. exclui o feed e confirma que a lista esvazia.

### CI (GitHub Actions)

| Workflow       | Gatilho                               | Passos                                                                                           |
| -------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `backend.yml`  | PR/push com mudanças em `backend/**`  | `poetry install`, `ruff check`, `ruff format --check`, `pytest`                                  |
| `frontend.yml` | PR/push com mudanças em `frontend/**` | `npm ci`, `biome check`, `vitest run`                                                            |
| `e2e.yml`      | PR para `main`                        | `docker compose up -d --build`, `npx playwright install --with-deps chromium`, `playwright test` |

> Use `paths`/`paths-ignore` conscientemente: o enunciado exige conferir na aba **Checks** se as verificações esperadas foram realmente acionadas para cada alteração.

---

## 📐 9. Convenções de código

- Python 3.12, type hints em funções públicas, `from __future__ import annotations`.
- Schemas Pydantic: `XxxCreate`, `XxxUpdate`, `XxxPatch`, `XxxRead`; `model_config = ConfigDict(from_attributes=True)` nos `*Read`.
- **Transações:** o _service_ faz commit/rollback; repositórios só consultam e `add`/`flush`. Nunca dois commits na mesma requisição.
- `get_db()` como dependência; nenhum `SessionLocal()` fora de `core/database.py` e `alembic/env.py`.
- Erros de domínio → `HTTPException` no service, `detail` em português e acionável.
- Nunca logar conteúdo de feed inteiro; logar `feed_id`, `url` e motivo curto.
- Migrações já aplicadas não são editadas: corrigir com nova revisão.
- Frontend: componentes funcionais, sem classe; nenhum `fetch` dentro de componente (só em `src/api`); nomes de arquivo `PascalCase.jsx` para componentes e `camelCase.js` para o resto.

---

## ✅ 10. Check-list de implementação

Cada passo só está concluído quando seu critério de aceite passa.

1. **Setup** — `pyproject.toml` (Poetry), `package.json` (Vite), `Dockerfile` de backend e frontend, `docker-compose.yml`, `.env.example`, `Makefile`, `README.md` inicial.
   _Aceite:_ `make up` sobe os três serviços; `GET http://localhost:8000/health` → 200; frontend responde em `:3000`.
2. **Banco e migrações** — `core/config.py`, `core/database.py`, Alembic apontando para `Base.metadata`.
   _Aceite:_ `alembic upgrade head` em banco vazio cria as 3 tabelas; `downgrade base` reverte.
3. **Models e schemas** — 3 tabelas + schemas de request/response.
   _Aceite:_ `/docs` lista os schemas; payload inválido → 422.
4. **Ingestão RSS** — `rss_service` com `fetch_feed_bytes`, parse e desduplicação por `(feed_id, guid)`.
   _Aceite:_ testes unitários de desduplicação passam sem rede.
5. **Repositórios e endpoints** — folders, feeds, articles, sync e contadores agregados.
   _Aceite:_ status codes da seção 3 conferem; `GET /folders` usa 1 query agregada.
6. **Frontend** — telas da seção 5 consumindo a API, com os três estados e toasts.
   _Aceite:_ todos os fluxos da seção 5 operáveis pelo navegador, sem erro no console; CORS ok a partir de `:3000` e `:5173`.
7. **Testes** — Pytest, Vitest e Playwright conforme a seção 8.
   _Aceite:_ `make test` verde e offline; `make e2e` verde; cobertura ≥ 80% nos módulos alvo.
8. **CI e PR** — workflows com filtros de caminho; PR `projeto-final` → `main` aberto e verde.
   _Aceite:_ aba Checks com os três workflows executados; nenhuma falha pendente.

---

## 🚦 11. Definition of Done

- [ ] `docker compose up --build` em máquina limpa sobe db + api + web e a aplicação funciona ponta a ponta, seguindo apenas o README.
- [ ] `alembic upgrade head` funciona em banco vazio e a migração corresponde aos models (rodada automaticamente no entrypoint da API).
- [ ] `make test` passa **sem rede**; `make e2e` passa com persistência real.
- [ ] `make lint` sem avisos (Ruff + Biome).
- [ ] Endpoints e telas batem com as seções 3 e 5; erros HTTP têm `detail` exibível na UI.
- [ ] Nenhum N+1 em listagens agregadas; toda listagem paginada.
- [ ] `.env` não versionado; segredos só em `.env.example`.
- [ ] README atualizado (seção 12) e vídeo linkado nele.
- [ ] Este AGENTS.md atualizado se alguma decisão da tabela de stack mudar.

---

## 📦 12. Entrega (regras do enunciado)

- **Branch obrigatória:** todo o desenvolvimento em **`projeto-final`**; PR aberto de `projeto-final` → `main`, **mantido aberto, sem merge**. Não criar branches/PRs auxiliares. Repositório e branch acessíveis aos avaliadores.
- **Histórico:** commits progressivos e coerentes com a evolução. Projeto inteiro em um único commit é motivo de nota zero.
- **Entrega no Teams até 28/11/2026:** link do repositório, link do PR e link do vídeo. Arquivo `.zip` **não** é aceito.
- **README.md obrigatório com:** objetivo e tema; funcionalidades; tecnologias; estrutura resumida; pré-requisitos; variáveis de ambiente; comandos de execução; migrações; testes; instruções de acesso à aplicação; link do vídeo.
- **Vídeo (5–10 min, narrado pelo aluno, aplicação real — não slides):** tema e funcionalidades; visão geral da arquitetura (frontend, backend, banco, comunicação); `docker compose up`; demonstração de cadastro, consulta, edição e exclusão; prova de persistência após recarregar a página; testes automatizados e resultado do GitHub Actions.
- **Vetos que zeram o projeto:** histórico artificial, containers que não sobem, entrega feita essencialmente por IA sem domínio demonstrável, branch errada, README incompatível com o código, plágio.

---

## 🛑 Guardrails para agentes

- Não invente endpoints, telas, tabelas ou dependências fora deste documento; proponha a mudança aqui primeiro.
- Não altere o contrato de desduplicação (`UNIQUE (feed_id, guid)` + fallback para `link`) nem o comportamento de `POST /read-all`.
- Não faça chamadas de rede reais em testes, nunca (E2E usa feed local mockado, não a internet).
- Não troque Poetry, Ruff, React, Vite, Biome, PostgreSQL, SQLAlchemy, Alembic ou Docker Compose — a stack é protegida pelo enunciado.
- Não implemente autenticação, filas, cache ou deploy: não são exigidos e não compensam requisito faltando.
- Não use `async def` no backend sem migrar toda a stack — ela é síncrona por decisão.
- Não implemente sync em background (threads/tarefas): o sync é síncrono e limitado por `FEED_FETCH_TIMEOUT`.
- Não faça merge do PR `projeto-final` → `main`.
