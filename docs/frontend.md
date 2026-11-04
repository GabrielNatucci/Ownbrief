# Frontend — plano de implementação

Aplicação **web** com aparência de app desktop de três painéis, consumindo a API do
`backend/`. Este documento é o contrato de trabalho: define stack, rotas, componentes,
estados, tokens e a ordem de execução com critérios de aceite.

Protótipo de referência: Figma `6NayvymEHdD2JMTKf20dV0` (RSS), frame 1280×1024.

---

## 1. Escopo

**Dentro:** três painéis (filtros/feeds, lista de artigos, leitor), filtros por leitura,
favorito, busca e período, sincronização, ações de leitura, gestão de feeds e pastas,
layout responsivo, navegação por teclado, testes e CI.

**Fora (registrado, não implementado):** autenticação, multiusuário, i18n real (o seletor
"PT" fica decorativo), configurações (engrenagem), tema escuro, leitura offline.

## 2. Stack e decisões

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Base | React 18 + **TypeScript** + Vite | Stack da disciplina; tipos do contrato da API |
| Rotas | `react-router-dom` | Seleção e filtros na URL |
| Dados | `fetch` em `src/api` + hooks próprios | Sem biblioteca de cache; nada além das práticas |
| Estilo | **CSS Modules** + `tokens.css` (custom properties) | Escolha do projeto; zero dependência de UI |
| Lint/format | Biome | Stack central da disciplina |
| Testes | Vitest + Testing Library; Playwright no E2E | Exigido |
| Ícones | SVG inline em `components/ui/icons` | Sem pacote de ícones |
| Sanitização | texto puro por padrão; DOMPurify só se necessário | `content` vem como HTML de terceiros |

Sem Tailwind, sem kit de UI, sem TanStack Query.

## 3. Contrato com a API

Base: `import.meta.env.VITE_API_URL` (default `http://localhost:8000`), prefixo `/api/v1`.

### Endpoints usados

| Uso | Rota |
| --- | --- |
| Lista de artigos | `GET /articles` |
| Artigo | `GET /articles/{id}` |
| Marcar lido | `PATCH /articles/{id}/read` |
| Favoritar | `PATCH /articles/{id}/favorite` |
| Marcar em lote | `POST /articles/read-all` |
| Pastas + contadores | `GET /folders` |
| Feeds + contadores | `GET /feeds?folder_id=` |
| Criar feed | `POST /feeds` |
| Mover/renomear feed | `PATCH /feeds/{id}` |
| Excluir feed | `DELETE /feeds/{id}` |
| Sincronizar | `POST /feeds/sync`, `POST /feeds/{id}/sync` |
| Pastas: criar/renomear/excluir | `POST /folders`, `PATCH /folders/{id}`, `DELETE /folders/{id}` |
| Contadores globais | `GET /stats` |
| Saúde | `GET /health` |

### Tipos (espelham os schemas Pydantic)

```ts
// src/api/types.ts
export type UUID = string;

export interface Article {
  id: UUID;
  feed_id: UUID;
  title: string;
  link: string;
  guid: string;
  description: string | null;
  author: string | null;
  content: string | null;
  published_at: string;
  is_read: boolean;
  is_favorite: boolean;
  created_at: string;
}

export interface ArticleList {
  items: Article[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface Feed {
  id: UUID;
  title: string;
  url: string;
  site_url: string | null;
  description: string | null;
  folder_id: UUID | null;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
  unread_count: number;
}

export interface Folder {
  id: UUID;
  name: string;
  created_at: string;
  feeds_count: number;
  unread_count: number;
}

export interface Stats {
  folders: number;
  feeds: number;
  feeds_with_error: number;
  articles: number;
  unread: number;
  favorites: number;
  last_synced_at: string | null;
}

export interface ApiError {
  detail: string;
  errors?: { field: string; message: string }[];
}
```

### Regras que o cliente precisa respeitar

- **Datas na query string:** enviar ISO com `Z` (`2026-11-04T03:00:00Z`). `+00:00` cru vira
  espaço na URL e a API responde `422`. Preferir `encodeURIComponent` sempre.
- **`limit`** máximo 200; para o layout, 50 é o padrão.
- **Erros:** `{detail: string}` sempre; `422` acrescenta `errors[]`. `400` = documento não
  é RSS; `409` = URL/nome duplicado; `503` = banco indisponível.
- **`content` pode vir nulo** (feed só publica summary) → o leitor usa `description`.
- **`unread_count`** já vem calculado em `/feeds` e `/folders`; não recalcular no cliente.

## 4. Estrutura de pastas

```text
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts        # fetch + baseUrl + parse de erro + query builder
│   │   ├── types.ts         # tipos acima
│   │   ├── articles.ts      # listArticles, setRead, setFavorite, markAllRead
│   │   ├── feeds.ts         # listFeeds, createFeed, updateFeed, deleteFeed, sync*
│   │   ├── folders.ts       # listFolders, createFolder, renameFolder, deleteFolder
│   │   └── stats.ts
│   ├── hooks/
│   │   ├── useArticles.ts   # { data, loading, error, reload }
│   │   ├── useFeeds.ts
│   │   ├── useFolders.ts
│   │   ├── useStats.ts
│   │   ├── useReadState.ts  # toggle otimista com rollback
│   │   └── useKeyboardNav.ts
│   ├── components/
│   │   ├── shell/AppShell.tsx, Header.tsx, FilterSegment.tsx, SyncButton.tsx,
│   │   │        SearchField.tsx, MarkAllRead.tsx
│   │   ├── sidebar/Sidebar.tsx, FilterNav.tsx, FeedList.tsx, FolderList.tsx,
│   │   │        AddFeedPopover.tsx
│   │   ├── list/ArticleList.tsx, ListHeader.tsx, SyncBanner.tsx, ArticleRow.tsx,
│   │   │       ListFooter.tsx
│   │   ├── reader/Reader.tsx, ReaderToolbar.tsx, ArticleHeader.tsx, ArticleBody.tsx,
│   │   │        ArticleFooter.tsx
│   │   ├── manage/FeedManager.tsx, FolderManager.tsx, ConfirmDialog.tsx
│   │   └── ui/      Monogram.tsx, UnreadDot.tsx, CountBadge.tsx, Skeleton.tsx,
│   │                EmptyState.tsx, ErrorState.tsx, Toast.tsx, IconButton.tsx, icons/
│   ├── lib/
│   │   ├── format.ts        # relativeTime, formatDate, readingTime, excerpt, plainText
│   │   ├── monogram.ts      # hash do título → cor + iniciais
│   │   └── query.ts         # searchParams ↔ filtros tipados
│   ├── pages/
│   │   ├── ArticlesPage.tsx     # shell principal
│   │   ├── ManagePage.tsx       # /manage/feeds e /manage/folders
│   │   └── NotFoundPage.tsx
│   ├── styles/tokens.css, global.css
│   ├── App.tsx
│   └── main.tsx
├── e2e/aggregator.spec.ts, playwright.config.ts, mock-feed.ts
├── biome.json
├── index.html
├── tsconfig.json
├── vite.config.ts
└── package.json
```

## 5. Rotas e URL como estado

```text
/articles?filter=unread|all|favorites|today&feed=<uuid>&folder=<uuid>&q=<texto>&article=<uuid>
/articles?article=<uuid>        # leitor aberto (mobile: página própria)
/manage/feeds
/manage/folders
*                                # 404
```

| Parâmetro | Efeito | Enviado à API |
| --- | --- | --- |
| `filter=unread` | lista não lidos | `is_read=false` |
| `filter=all` | tudo | — |
| `filter=favorites` | favoritos | `is_favorite=true` |
| `filter=today` | hoje | `published_since=<00:00 local em UTC>` |
| `feed` | feed selecionado | `feed_id=` |
| `folder` | pasta selecionada | `folder_id=` |
| `q` | busca | `q=` (debounce 300 ms) |
| `article` | artigo aberto | `GET /articles/{id}` se não estiver na página |

Trocar filtro **limpa** `article` (o artigo pode não pertencer ao novo recorte). `feed` e
`folder` são mutuamente exclusivos.

## 6. Layout

```css
/* AppShell.module.css */
.shell {
  display: grid;
  grid-template-columns: var(--w-sidebar) var(--w-list) minmax(0, 1fr);
  grid-template-rows: var(--h-header) minmax(0, 1fr);
  height: 100dvh;
}
.pane { min-height: 0; overflow-y: auto; }
```

| Faixa | Colunas | Comportamento |
| --- | --- | --- |
| ≥ 1180 px | 256px / 384px / resto | três painéis, como o protótipo |
| 820–1179 px | 384px / resto | sidebar vira drawer sobreposto (`aria-expanded`) |
| < 820 px | 1 coluna | lista vira página; `?article=` abre o leitor em tela cheia; voltar retorna à lista |

`100dvh` (não `100vh`) para não brigar com a barra do navegador no celular.
Cada painel tem seu próprio scroll; a página nunca rola.

## 7. Inventário de componentes

| Componente | Props principais | Estados a renderizar |
| --- | --- | --- |
| `AppShell` | `sidebar`, `list`, `reader` | 1/2/3 painéis por breakpoint |
| `Header` | filtro atual, `onFilter`, `onSync`, `syncing`, `q` | sincronizando (spinner + disabled), erro de sync |
| `FilterSegment` | `value`, `onChange` | ativo/inativo, foco |
| `SearchField` | `value`, `onChange` | vazio, com texto, foco, atalho `⌘K` |
| `Sidebar` | `stats`, `folders`, `feeds`, seleção | carregando (skeleton), erro (retry), vazio |
| `FeedList` | feeds, `selectedId` | feed com erro (`last_error`), feed sem artigos (esmaecido) |
| `AddFeedPopover` | `folders`, `onCreated` | idle, enviando, 400/409, sucesso |
| `ArticleList` | `articles`, `selectedId`, `hasMore` | loading, vazio, erro, fim da lista |
| `SyncBanner` | `feeds.withError` | oculto quando não há erro |
| `ArticleRow` | `article`, `selected`, `onRead`, `onFavorite` | selecionado, não lido, favorito, hover, foco |
| `ListFooter` | `total`, `offset` | atalhos; "carregar mais" |
| `Reader` | `article` | vazio (nenhum selecionado), carregando, erro |
| `ArticleBody` | `content`, `description` | com HTML, só resumo, vazio |
| `ConfirmDialog` | título, descrição, `onConfirm` | fechado, aberto, confirmando |

Regra transversal: **todo painel** que busca dados expõe `loading` (skeleton), `error`
(mensagem + "Tentar novamente") e `empty` (texto + ação).

## 8. Dados, cache e mutações

- Um hook por recurso, no formato `{ data, loading, error, reload }`; `reload` é chamado
  após mutações que mudam contadores.
- **Refetch coordenado:** depois de `sync`, `criar/excluir feed` ou `read-all`, recarregar
  `articles`, `feeds`, `folders` e `stats` — os contadores vivem em três endpoints.
- **Toggle otimista:** `is_read`/`is_favorite` atualizam o item na lista na hora; em erro,
  revertem e mostram toast com `detail`.
- **Marcar todos como lidos:** usa o escopo atual.
  `feed` → `{feed_id}`; `folder` → `{folder_id}`; `filter=unread` sem feed/pasta →
  `{article_ids}` dos itens carregados. Em `favorites` e busca textual o botão fica
  desabilitado com tooltip, porque a API não cobre esse recorte.
- **Sincronizar:** `POST /feeds/sync`; enquanto roda, botão em `disabled` com rótulo
  "Sincronizando…". Falha por feed não derruba a tela — aparece no `SyncBanner`.

## 9. Tokens e tipografia

```css
/* src/styles/tokens.css */
:root {
  --color-brand: #007aff;
  --color-surface: #ffffff;
  --color-surface-sidebar: #f5f5f7;
  --color-surface-raised: #fafafc;
  --color-text-primary: #1d1d1f;
  --color-text-body: #2c2c2e;
  --color-text-secondary: #8e8e8f;
  --color-warning: #ff9500;
  --color-border: #e5e5ea;
  --color-divider: #f0f0f4;
  --radius-control: 7px;
  --radius-card: 8px;
  --w-sidebar: 256px;
  --w-list: 384px;
  --h-header: 49px;
  --font-sans: "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
  --text-xs: 10px; --text-sm: 11px; --text-base: 12px;
  --text-md: 14px; --text-lg: 15px; --text-title: 30px;
}
```

Escala do protótipo: título do leitor 30/700; corpo 15/1.8; título da lista 14/600;
resumo 12; meta 11–12; rótulos de seção 10 caixa alta. Nenhum hex fora de `tokens.css`.

## 10. Acessibilidade e teclado

- Landmarks: `<header>`, `<aside>` (sidebar), `<section aria-label="Artigos">`,
  `<main aria-label="Leitura">`.
- Lista com `role="listbox"`, itens `role="option"` e `aria-selected`; foco único
  (roving tabindex).
- `aria-live="polite"` no status de sincronização e nos toasts.
- Anel de foco visível em todos os interativos (o protótipo não define; usar
  `outline: 2px solid var(--color-brand)`).
- Atalhos: `j`/`k` próximo/anterior, `m` alterna lido, `s` favorito, `⌘K`/`Ctrl+K` foca
  busca, `Esc` fecha popover/drawer, `?` abre ajuda.
- Contraste mínimo AA nos textos secundários.

## 11. Testes

**Vitest + Testing Library**

- `ArticleRow`: selecionado altera estilo; clique na estrela chama `PATCH favorite` uma vez;
  item lido não mostra ponto.
- `FilterSegment`: troca de filtro emite valor correto.
- `ArticleList`: skeleton → itens; vazio → `EmptyState`; erro → `ErrorState` com retry.
- `AddFeedPopover`: URL vazia bloqueia; `409` mostra `detail`.
- `useReadState`: otimismo e rollback em erro (mock de `fetch`).

**Playwright (E2E, persistência real)**

1. abre `/articles`, cria pasta "Tecnologia";
2. adiciona feed servido por `e2e/mock-feed.ts` (XML local, sem internet);
3. marca um artigo como lido e outro como favorito;
4. recarrega a página e confirma os estados;
5. exclui o feed e confirma lista vazia.

**CI**

| Workflow | Gatilho | Passos |
| --- | --- | --- |
| `frontend.yml` | PR/push com `frontend/**` | `npm ci`, `biome check`, `vitest run` |
| `e2e.yml` | PR para `main` | `docker compose up -d --build`, `playwright install --with-deps chromium`, `playwright test` |

## 12. Fases e critérios de aceite

| # | Fase | Aceite |
| --- | --- | --- |
| 1 | Scaffold: Vite, TS, Biome, tokens, `AppShell` vazio | 1280px mostra 3 painéis; página não rola; cada painel rola |
| 2 | Camada de dados: `client`, tipos, hooks | lista renderiza os 60 artigos reais; loading e erro visíveis |
| 3 | Sidebar + filtros + busca | clicar filtro muda a URL e recarrega; contadores do `/stats` |
| 4 | Lista + seleção + teclado | `j/k` navega; seleção vai para `?article=`; lido otimista |
| 5 | Reader | título, autor, data, `content` ou `description`, link externo, copiar |
| 6 | Gestão de feeds/pastas | criar por URL (400/409 tratados); mover; excluir com confirmação |
| 7 | Responsivo | 3 faixas da seção 6, sem overflow horizontal |
| 8 | A11y | fluxo completo só com teclado; foco visível; landmarks |
| 9 | Testes e CI | `vitest` e `playwright` verdes; dois workflows passando |

Um commit por fase, no padrão `feat(web): …` / `test(web): …` / `fix(web): …`.

## 13. Riscos e decisões pendentes

- **HTML de terceiros no reader.** Fase 1 renderiza texto puro (strip de tags). Se o
  resultado ficar pobre, fase 6+ adiciona DOMPurify e libera formatação — nunca
  `dangerouslySetInnerHTML` sem sanitização.
- **Estado "lido" no protótipo não existe** (só há itens não lidos). Precisa de decisão
  visual: ponto ausente + título em peso normal, ou opacidade reduzida. Aguarda designer.
- **Faixa < 820px** não está desenhada no Figma. Aguarda designer para drawer e header.
- **Popover de idioma / engrenagem / tamanho de texto** existem no protótipo sem conteúdo;
  ficam como placeholder até haver requisito.
- **`unread_count` pode divergir** da soma visível depois de um `read-all` se o cliente não
  recarregar feeds e pastas — por isso o refetch coordenado é obrigatório.

## 14. Definição de pronto

- [ ] `npm run build` sem erro de tipo
- [ ] `npm run lint` (Biome) limpo
- [ ] `npx vitest run` e `npx playwright test` verdes
- [ ] fluxo completo (criar pasta → adicionar feed → ler → favoritar → excluir) pelo navegador
- [ ] layout nas três faixas, sem scroll na página
- [ ] navegação completa por teclado
- [ ] nenhuma cor/medida fora de `tokens.css`
- [ ] README e AGENTS.md atualizados com o que existe de fato
