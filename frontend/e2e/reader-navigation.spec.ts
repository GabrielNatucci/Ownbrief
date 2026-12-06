import { type Locator, type Page, expect, test } from '@playwright/test';
import { makeArticle } from '../src/test/fixtures';

const title = 'Artigo descartável';
const feed = 'Feed descartável';
const longWord = 'PalavraSemEspaços'.repeat(24);
const detail = 'Falha simulada ao salvar';
const markRead = 'Marcar como lido';
const markUnread = 'Marcar como não lido';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function mockLibrary(page: Page, initiallyRead = false) {
  const article = makeArticle({
    title,
    author: longWord,
    content: `<p>${longWord}</p><pre>${longWord}</pre>`
  });
  let isRead = initiallyRead;
  let failNext = false;
  let writes = 0;
  await page.route('**/health', (route) =>
    route.fulfill({ json: { status: 'ok' } })
  );
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/v1', '');
    if (path.endsWith('/read')) {
      writes += 1;
      if (failNext) {
        failNext = false;
        return route.fulfill({ status: 500, json: { detail } });
      }
      isRead = route.request().postDataJSON().is_read;
      return route.fulfill({ json: { ...article, is_read: isRead } });
    }
    switch (path) {
      case '/articles': {
        const items =
          (url.searchParams.get('is_read') === 'false' && isRead) ||
          url.searchParams.get('is_favorite') === 'true'
            ? []
            : [{ ...article, is_read: isRead }];
        return route.fulfill({
          json: {
            items,
            total: items.length,
            limit: 50,
            offset: 0,
            has_more: false
          }
        });
      }
      case `/articles/${article.id}`:
        return route.fulfill({ json: { ...article, is_read: isRead } });
      case '/feeds':
        return route.fulfill({
          json: [
            {
              id: article.feed_id,
              title: feed,
              site_url: 'https://example.test',
              unread_count: Number(!isRead)
            }
          ]
        });
      case '/folders':
        return route.fulfill({ json: [] });
      case '/stats':
        return route.fulfill({
          json: { unread: Number(!isRead), articles: 1, feeds: 1, favorites: 0 }
        });
      default:
        return route.abort();
    }
  });
  return {
    id: article.id,
    feedId: article.feed_id,
    writes: () => writes,
    failNext: () => {
      failNext = true;
    }
  };
}

const listPane = (page: Page) => page.getByRole('region', { name: 'Artigos' });
const readerPane = (page: Page) => page.getByRole('main', { name: 'Leitura' });
const articleRow = (page: Page) =>
  listPane(page).getByRole('button', { name: new RegExp(title) });

async function expectNoOverflow(page: Page) {
  expect(
    await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'html, body, #root, header, aside, main, section, article'
        )
      ]
        .filter(
          (element) =>
            element.clientWidth > 0 &&
            element.scrollWidth > element.clientWidth + 1
        )
        .map((element) => element.tagName)
    )
  ).toEqual([]);
}

for (const width of [320, 375, 390, 768]) {
  test.describe(`celular ${width}px`, () => {
    test.use({
      viewport: { width, height: 740 },
      hasTouch: true,
      isMobile: true
    });

    test('menu, feed, lista e leitor cabem na tela e permitem voltar', async ({
      page
    }) => {
      const library = await mockLibrary(page);
      await page.goto('/articles');
      const menuButton = page.getByRole('button', {
        name: 'Menu',
        exact: true
      });
      const menu = page.getByRole('complementary', {
        name: 'Filtros, feeds e pastas'
      });
      await expect(listPane(page)).toBeVisible();
      await expect(menu).toBeHidden();
      await expectNoOverflow(page);
      await menuButton.tap();
      await expect(menu).toBeVisible();
      await expect(listPane(page)).toBeHidden();
      await expectNoOverflow(page);
      await menu.getByRole('button', { name: new RegExp(`^${feed},`) }).tap();
      await expect(page).toHaveURL(new RegExp(`feed=${library.feedId}`));
      await expect(listPane(page)).toBeVisible();
      await expect(menu).toBeHidden();
      await expect(
        listPane(page).getByRole('heading', { name: feed })
      ).toBeVisible();

      await articleRow(page).tap();
      await expect(
        readerPane(page).getByRole('heading', { name: title })
      ).toBeVisible();
      await expect(listPane(page)).toBeHidden();
      const read = readerPane(page).getByRole('button', {
        name: markRead,
        exact: true
      });
      expect((await read.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await expectNoOverflow(page);
      await read.tap();
      await expect(
        readerPane(page).getByRole('button', { name: markUnread })
      ).toBeVisible();
      await readerPane(page).getByRole('button', { name: markUnread }).tap();
      await expect(read).toBeVisible();
      await expectNoOverflow(page);

      await page.goBack();
      await expect(articleRow(page)).toBeVisible();
      await expect(page).not.toHaveURL(/article=/);
      await page.goForward();
      await expect(
        readerPane(page).getByRole('heading', { name: title })
      ).toBeVisible();
      await page.getByRole('button', { name: 'Voltar para a lista' }).tap();
      await expect(articleRow(page)).toBeFocused();
      await expect(page).toHaveURL(new RegExp(`feed=${library.feedId}$`));
      await expectNoOverflow(page);
    });
  });
}

async function pauseNextSidebarSlide(sidebar: Locator) {
  await sidebar.evaluate((menu) => {
    const pause = (event: Event) => {
      if (
        !(event instanceof TransitionEvent) ||
        event.target !== menu ||
        event.propertyName !== 'transform'
      )
        return;
      menu.removeEventListener('transitionrun', pause);
      const slide = menu
        .getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'transform'
        );
      const duration = slide?.effect?.getComputedTiming().activeDuration;
      if (!slide || !duration) return;
      slide.pause();
      slide.currentTime = duration / 2;
    };
    menu.addEventListener('transitionrun', pause);
  });
}

test.describe('menu móvel', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('desliza nas duas direções e transfere foco ao abrir e fechar', async ({
    page
  }) => {
    await mockLibrary(page);
    await page.goto('/articles');

    const toggle = page.locator('[aria-controls="app-sidebar"]');
    const sidebar = page.locator('#app-sidebar');
    const list = page.locator('section[aria-label="Artigos"]');
    await expect(sidebar).toBeHidden();
    await expect(articleRow(page)).toBeVisible();

    const expectMidSlide = async () => {
      await expect
        .poll(() =>
          sidebar.evaluate((menu) => {
            const { left, right } = menu.getBoundingClientRect();
            return (
              menu
                .getAnimations()
                .some(({ playState }) => playState === 'paused') &&
              left < 0 &&
              right > 0
            );
          })
        )
        .toBe(true);
    };

    await pauseNextSidebarSlide(sidebar);
    await toggle.press('Enter');
    await expectMidSlide();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(list).toHaveAttribute('inert', '');
    await expect(listPane(page)).toHaveCount(0);
    await list.evaluate((pane) => (pane as HTMLElement).focus());
    await expect(sidebar).toBeFocused();
    await sidebar.evaluate((menu) => {
      for (const animation of menu.getAnimations()) animation.finish();
    });
    await expect.poll(async () => (await sidebar.boundingBox())?.x).toBe(0);

    await pauseNextSidebarSlide(sidebar);
    await page.keyboard.press('Escape');
    await expectMidSlide();
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toHaveAttribute('inert', '');
    await expect(page.getByRole('complementary')).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(list).toBeFocused();
    await sidebar.evaluate((menu) => {
      for (const animation of menu.getAnimations()) animation.finish();
    });
    await expect(sidebar).toBeHidden();
    await expect(articleRow(page)).toBeVisible();
  });

  test('abre e fecha sem transição com movimento reduzido', async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockLibrary(page);
    await page.goto('/articles');

    const sidebar = page.locator('#app-sidebar');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(sidebar).toHaveCSS('transition-property', 'none');
    expect((await sidebar.boundingBox())?.x).toBe(0);
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    expect(await sidebar.isHidden()).toBe(true);
    await expect(listPane(page)).toBeFocused();
  });
});

test('desktop mantém as três áreas, atalhos e filtro após salvar e recarregar', async ({
  page
}) => {
  const library = await mockLibrary(page);
  await page.goto('/articles');
  await articleRow(page).click();
  await expect(
    page.getByRole('complementary', { name: 'Filtros, feeds e pastas' })
  ).toBeVisible();
  await expect(listPane(page)).toBeVisible();
  await readerPane(page)
    .getByRole('button', { name: markRead, exact: true })
    .click();
  await expect(articleRow(page)).toHaveCount(0);
  await expect(
    readerPane(page).getByRole('heading', { name: title })
  ).toBeVisible();
  await expect(
    readerPane(page).getByRole('button', { name: markUnread })
  ).toBeVisible();
  await page.reload();
  await expect(
    readerPane(page).getByRole('button', { name: markUnread })
  ).toBeVisible();
  await page.keyboard.press('m');
  await expect(articleRow(page)).toBeVisible();
  await expect(
    readerPane(page).getByRole('button', { name: markRead, exact: true })
  ).toBeVisible();
  expect(library.writes()).toBe(2);
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/article=/);
  await page.keyboard.press('j');
  await expect(
    readerPane(page).getByRole('heading', { name: title })
  ).toBeVisible();
  await expectNoOverflow(page);
});

test('falha no leitor móvel preserva estado e permite nova tentativa pelo link direto', async ({
  page
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const library = await mockLibrary(page, true);
  library.failNext();
  await page.goto(`/articles?article=${library.id}`);
  const unread = readerPane(page).getByRole('button', { name: markUnread });
  await unread.click();
  await expect(page.getByRole('alert')).toHaveText(new RegExp(detail));
  await expect(unread).toBeEnabled();
  await unread.click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(
    readerPane(page).getByRole('button', { name: markRead, exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Voltar para a lista' }).click();
  await expect(articleRow(page)).toBeVisible();
  expect(library.writes()).toBe(2);
});

test('uma resposta de detalhe anterior não desfaz a última gravação', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const releaseDetail = deferred();
  const detailStarted = deferred();
  const releaseList = deferred();
  await page.route(`**/articles/${library.id}`, async (route) => {
    if (library.writes() !== 1) return route.fallback();
    detailStarted.resolve();
    await releaseDetail.promise;
    await route.fulfill({ json: makeArticle({ title, is_read: true }) });
  });
  await page.route('**/articles?is_read=false', async (route) => {
    if (library.writes() === 2) await releaseList.promise;
    await route.fallback();
  });
  try {
    await page.goto('/articles');
    await articleRow(page).click();
    const emptyList = page.waitForResponse(
      (response) =>
        response.url().endsWith('/articles?is_read=false') &&
        response.json().then((list) => list.total === 0)
    );
    await readerPane(page)
      .getByRole('button', { name: markRead, exact: true })
      .click();
    await detailStarted.promise;
    await (await emptyList).finished();
    await expect(
      listPane(page).getByText('Nenhum artigo encontrado.')
    ).toBeVisible();
    await readerPane(page).getByRole('button', { name: markUnread }).click();
    const read = readerPane(page).getByRole('button', {
      name: markRead,
      exact: true
    });
    await expect(read).toBeEnabled();
    const staleResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/articles/${library.id}`) &&
        response.request().method() === 'GET' &&
        response.json().then((article) => article.is_read === true)
    );
    releaseDetail.resolve();
    await (await staleResponse).finished();
    // Flush rendering while the updated unread list is still in flight.
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    await expect(read).toBeEnabled();
  } finally {
    releaseDetail.resolve();
    releaseList.resolve();
  }
  await expect(articleRow(page)).toBeVisible();
});

test('marcar todos no feed atualiza detalhe de artigo além dos primeiros 50', async ({
  page
}) => {
  const library = await mockLibrary(page);
  let bulkSaved = false;
  const firstPage = Array.from({ length: 50 }, (_, index) =>
    makeArticle({
      id: `primeira-pagina-${index}`,
      feed_id: library.feedId,
      title: `Outro artigo ${index}`
    })
  );
  await page.route('**/articles?**', async (route) => {
    if (
      new URL(route.request().url()).searchParams.get('feed_id') !==
      library.feedId
    ) {
      return route.fallback();
    }
    return route.fulfill({
      json: {
        items: bulkSaved ? [] : firstPage,
        total: bulkSaved ? 0 : 51,
        limit: 50,
        offset: 0,
        has_more: !bulkSaved
      }
    });
  });
  await page.route(`**/articles/${library.id}`, (route) =>
    route.fulfill({ json: makeArticle({ title, is_read: bulkSaved }) })
  );
  await page.route('**/articles/read-all', (route) => {
    expect(route.request().postDataJSON()).toEqual({ feed_id: library.feedId });
    bulkSaved = true;
    return route.fulfill({
      json: {
        updated: 51,
        updated_article_ids: [...firstPage.map(({ id }) => id), library.id]
      }
    });
  });
  await page.goto(`/articles?feed=${library.feedId}&article=${library.id}`);
  await expect(listPane(page).getByRole('listitem')).toHaveCount(50);
  await expect(
    readerPane(page).getByRole('button', { name: markRead, exact: true })
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
  await expect(listPane(page).getByRole('listitem')).toHaveCount(0);
  await expect(
    readerPane(page).getByRole('button', { name: markUnread })
  ).toBeEnabled();
});

test('503 na atualização mantém a lista clicável e permite tentar novamente', async ({
  page
}) => {
  const library = await mockLibrary(page);
  let fail = true;
  const other = makeArticle({ id: 'outro', title: 'Artigo restante' });
  await page.route('**/articles?is_read=false', (route) => {
    if (library.writes() && fail) {
      return route.fulfill({
        status: 503,
        json: { detail: 'Lista indisponível' }
      });
    }
    const items = library.writes() ? [other] : [makeArticle({ title }), other];
    return route.fulfill({
      json: {
        items,
        total: items.length,
        limit: 50,
        offset: 0,
        has_more: false
      }
    });
  });
  await page.goto('/articles');
  await articleRow(page).click();
  await readerPane(page)
    .getByRole('button', { name: markRead, exact: true })
    .click();
  await expect(listPane(page).getByRole('alert')).toContainText(
    'Lista indisponível'
  );
  await expect(articleRow(page)).toHaveCount(0);
  const remaining = listPane(page).getByRole('button', {
    name: /Artigo restante/
  });
  await remaining.click();
  await expect(
    readerPane(page).getByRole('heading', { name: other.title })
  ).toBeVisible();
  fail = false;
  await listPane(page)
    .getByRole('button', { name: 'Tentar novamente' })
    .click();
  await expect(listPane(page).getByRole('alert')).toHaveCount(0);
  await expect(remaining).toBeVisible();
});

test('gaveta a 1000px contém Tab e Enter e devolve foco ao fechar', async ({
  page
}) => {
  await page.setViewportSize({ width: 1000, height: 740 });
  await mockLibrary(page);
  await page.goto('/articles');
  const row = await articleRow(page).elementHandle();
  const toggle = page.getByRole('button', { name: /painel/ });
  await toggle.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('#app-sidebar');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const inDrawer = () =>
    page.evaluate(
      () =>
        !!document.activeElement?.closest(
          '#app-sidebar, [aria-controls="app-sidebar"]'
        )
    );

  await expect.poll(inDrawer).toBe(true);
  for (const key of ['Shift+Tab', ...Array(14).fill('Tab')]) {
    await page.keyboard.press(key);
    expect(await inDrawer()).toBe(true);
  }
  await menu.focus();
  await row?.evaluate((element) => (element as HTMLButtonElement).focus());
  expect(await inDrawer()).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/article=/);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();
  await articleRow(page).focus();
  await page.keyboard.press('Enter');
  await expect(
    readerPane(page).getByRole('heading', { name: title })
  ).toBeVisible();
});

test('atualização de leitura não apaga favorito pendente ou confirmado', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const favoriteStarted = deferred();
  const confirmFavorite = deferred();
  let isFavorite = false;
  await page.route('**/articles', (route) =>
    route.fulfill({
      json: {
        items: [
          makeArticle({
            title,
            is_read: library.writes() > 0,
            is_favorite: isFavorite
          })
        ],
        total: 1,
        limit: 50,
        offset: 0,
        has_more: false
      }
    })
  );
  await page.route(`**/articles/${library.id}/favorite`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ is_favorite: true });
    favoriteStarted.resolve();
    await confirmFavorite.promise;
    isFavorite = true;
    return route.fulfill({
      json: makeArticle({ title, is_favorite: true, is_read: true })
    });
  });
  const star = readerPane(page).getByRole('button', { name: /favoritos/ });
  try {
    await page.goto('/articles?filter=all');
    await articleRow(page).click();
    await star.click();
    await favoriteStarted.promise;
    const oldFavoriteList = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/articles') &&
        response
          .json()
          .then(({ items }) => items[0].is_read && !items[0].is_favorite)
    );
    await readerPane(page)
      .getByRole('button', { name: markRead, exact: true })
      .click();
    await (await oldFavoriteList).finished();
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    const pendingStar = await star.getAttribute('aria-pressed');
    const favoriteResponse = page.waitForResponse(
      `**/articles/${library.id}/favorite`
    );
    confirmFavorite.resolve();
    await (await favoriteResponse).finished();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await expect(
      listPane(page).getByRole('button', { name: /favoritos/ })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      readerPane(page).getByRole('button', { name: markUnread })
    ).toBeEnabled();
    expect(pendingStar).toBe('true');
  } finally {
    confirmFavorite.resolve();
  }
});

for (const scope of ['ids da lista', 'feed com link direto']) {
  test(`gravação em lote por ${scope} prevalece sobre 503 da lista e do detalhe`, async ({
    page
  }) => {
    const library = await mockLibrary(page);
    const direct = scope === 'feed com link direto';
    const row = makeArticle({
      ...(direct
        ? { id: 'outro-artigo', title: 'Na primeira página' }
        : { title })
    });
    let saved = false;
    const listUrl = direct
      ? `/articles?feed_id=${library.feedId}&is_read=false`
      : '/articles?is_read=false';
    await page.route(`**${listUrl}`, (route) =>
      saved
        ? route.fulfill({ status: 503, json: { detail: 'Lista indisponível' } })
        : route.fulfill({
            json: {
              items: [row],
              total: direct ? 2 : 1,
              limit: 50,
              offset: 0,
              has_more: false
            }
          })
    );
    await page.route(`**/articles/${library.id}`, (route) =>
      saved
        ? route.fulfill({
            status: 503,
            json: { detail: 'Detalhe indisponível' }
          })
        : route.fallback()
    );
    await page.route('**/articles/read-all', (route) => {
      expect(route.request().postDataJSON()).toEqual(
        direct ? { feed_id: library.feedId } : { article_ids: [library.id] }
      );
      saved = true;
      return route.fulfill({
        json: {
          updated: direct ? 2 : 1,
          updated_article_ids: direct ? [row.id, library.id] : [library.id]
        }
      });
    });
    await page.goto(
      direct
        ? `/articles?feed=${library.feedId}&article=${library.id}`
        : '/articles'
    );
    if (!direct) await articleRow(page).click();
    await expect(
      readerPane(page).getByRole('button', { name: markRead, exact: true })
    ).toBeEnabled();
    await expect(listPane(page).getByRole('listitem')).toHaveCount(1);
    await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
    await expect(listPane(page).getByRole('alert')).toContainText(
      'Lista indisponível'
    );
    await expect(listPane(page).getByRole('listitem')).toHaveCount(0);
    await expect(
      listPane(page).getByText('0 artigos', { exact: true })
    ).toBeVisible();
    await expect(
      readerPane(page).getByRole('heading', { name: title })
    ).toBeVisible();
    await expect(
      readerPane(page).getByRole('button', { name: markUnread })
    ).toBeEnabled();
  });
}

test('lote por feed não oculta artigo sincronizado após a gravação', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const committed = deferred();
  const releaseResponse = deferred();
  const original = makeArticle({ title });
  const added = makeArticle({ id: 'novo', title: 'Novo após o lote' });
  let synced = false;
  let delivered = false;
  await page.route('**/feeds/sync', (route) => {
    synced = true;
    return route.fulfill({ json: { synced: 1, failed: 0, new_articles: 1 } });
  });
  await page.route('**/articles?feed_id=**', (route) =>
    delivered
      ? route.fulfill({ status: 503, json: { detail: 'Lista indisponível' } })
      : route.fulfill({
          json: {
            items: synced ? [added] : [original],
            total: 1,
            limit: 50,
            offset: 0,
            has_more: false
          }
        })
  );
  await page.route('**/articles/read-all', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ feed_id: library.feedId });
    committed.resolve();
    await releaseResponse.promise;
    delivered = true;
    return route.fulfill({
      json: { updated: 1, updated_article_ids: [original.id] }
    });
  });
  try {
    await page.goto(`/articles?feed=${library.feedId}`);
    await expect(articleRow(page)).toBeVisible();
    await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
    await committed.promise;
    await page.getByRole('button', { name: 'Sincronizar' }).click();
    const newRow = listPane(page).getByRole('button', {
      name: /Novo após o lote/
    });
    await expect(newRow).toBeVisible();
    await newRow.click();
    releaseResponse.resolve();
    await expect(listPane(page).getByRole('alert')).toContainText(
      'Lista indisponível'
    );
    await expect(newRow).toBeVisible();
    await expect(
      readerPane(page).getByRole('button', { name: markRead, exact: true })
    ).toBeEnabled();
  } finally {
    releaseResponse.resolve();
  }
});

test('lote por pasta atualiza o 51º artigo com feeds indisponíveis e GETs 503', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const firstPage = Array.from({ length: 50 }, (_, index) =>
    makeArticle({
      id: `pagina-${index}`,
      title: `Artigo na página ${index}`
    })
  );
  let committed = false;
  await page.route(/\/api\/v1\/feeds(?:\?|$)/, (route) =>
    route.fulfill({ status: 503, json: { detail: 'Feeds indisponíveis' } })
  );
  await page.route('**/articles?folder_id=pasta**', (route) =>
    committed
      ? route.fulfill({ status: 503, json: { detail: 'Lista indisponível' } })
      : route.fulfill({
          json: {
            items: firstPage,
            total: 51,
            limit: 50,
            offset: 0,
            has_more: true
          }
        })
  );
  await page.route(`**/articles/${library.id}`, (route) =>
    committed
      ? route.fulfill({ status: 503, json: { detail: 'Detalhe indisponível' } })
      : route.fallback()
  );
  await page.route('**/articles/read-all', (route) => {
    expect(route.request().postDataJSON()).toEqual({ folder_id: 'pasta' });
    committed = true;
    return route.fulfill({
      json: {
        updated: 51,
        updated_article_ids: [...firstPage.map(({ id }) => id), library.id]
      }
    });
  });
  await page.goto(`/articles?folder=pasta&article=${library.id}`);
  await expect(listPane(page).getByRole('listitem')).toHaveCount(50);
  await expect(
    readerPane(page).getByRole('button', { name: markRead, exact: true })
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
  await expect(listPane(page).getByRole('alert')).toContainText(
    'Lista indisponível'
  );
  await expect(listPane(page).getByRole('listitem')).toHaveCount(0);
  await expect(
    readerPane(page).getByRole('button', { name: markUnread })
  ).toBeEnabled();
});

test('resposta legada sem IDs não presume mudanças locais se a reconsulta falhar', async ({
  page
}) => {
  await mockLibrary(page);
  let saved = false;
  await page.route('**/articles?is_read=false', (route) =>
    saved
      ? route.fulfill({ status: 503, json: { detail: 'Lista indisponível' } })
      : route.fallback()
  );
  await page.route('**/articles/read-all', (route) => {
    saved = true;
    return route.fulfill({ json: { updated: 1 } });
  });
  await page.goto('/articles');
  await articleRow(page).click();
  await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
  await expect(listPane(page).getByRole('alert')).toContainText(
    'Lista indisponível'
  );
  await expect(articleRow(page)).toBeVisible();
  await expect(
    readerPane(page).getByRole('button', { name: markRead, exact: true })
  ).toBeEnabled();
  saved = false;
  await listPane(page)
    .getByRole('button', { name: 'Tentar novamente' })
    .click();
  await expect(listPane(page).getByRole('alert')).toHaveCount(0);
});

for (const synchronizedRevision of [0, 2]) {
  test(`resposta atrasada do lote respeita revisão sincronizada ${synchronizedRevision}`, async ({
    page
  }) => {
    const library = await mockLibrary(page);
    const batchStarted = deferred();
    const releaseBatch = deferred();
    const original = makeArticle({ title, read_revision: 0 });
    let synchronized = false;
    let delivered = false;
    await page.route('**/feeds/sync', (route) => {
      synchronized = true;
      return route.fulfill({ json: { synced: 1, failed: 0, new_articles: 0 } });
    });
    await page.route('**/articles?feed_id=**', (route) =>
      delivered
        ? route.fulfill({ status: 503, json: { detail: 'Lista indisponível' } })
        : route.fulfill({
            json: {
              items: [
                {
                  ...original,
                  read_revision: synchronized ? synchronizedRevision : 0
                }
              ],
              total: 1,
              limit: 50,
              offset: 0,
              has_more: false
            }
          })
    );
    await page.route(`**/articles/${library.id}`, (route) =>
      delivered
        ? route.fulfill({
            status: 503,
            json: { detail: 'Detalhe indisponível' }
          })
        : route.fulfill({ json: original })
    );
    await page.route('**/articles/read-all', async (route) => {
      batchStarted.resolve();
      await releaseBatch.promise;
      delivered = true;
      return route.fulfill({
        json: {
          updated: 1,
          updated_article_ids: [original.id],
          updated_article_revisions: { [original.id]: 1 }
        }
      });
    });
    try {
      await page.goto(`/articles?feed=${library.feedId}`);
      await articleRow(page).click();
      await page
        .getByRole('button', { name: 'Marcar todos como lidos' })
        .click();
      await batchStarted.promise;
      const syncResponse = page.waitForResponse('**/articles?feed_id=**');
      await page.getByRole('button', { name: 'Sincronizar' }).click();
      await (await syncResponse).finished();
      await expect(
        page.getByRole('button', { name: 'Sincronizar' })
      ).toBeEnabled();
      await expect(articleRow(page)).toBeVisible();
      releaseBatch.resolve();
      await expect(listPane(page).getByRole('alert')).toContainText(
        'Lista indisponível'
      );
      if (synchronizedRevision === 2) {
        await expect(articleRow(page)).toBeVisible();
        await expect(
          readerPane(page).getByRole('button', { name: markRead, exact: true })
        ).toBeEnabled();
      } else {
        await expect(articleRow(page)).toHaveCount(0);
        await expect(
          readerPane(page).getByRole('button', { name: markUnread })
        ).toBeEnabled();
      }
    } finally {
      releaseBatch.resolve();
    }
  });
}

test('revisão do detalhe sobrevive à troca para uma lista mais antiga e lote com 503', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const releaseList = deferred();
  const releaseBatch = deferred();
  const stale = makeArticle({ title, read_revision: 0 });
  let delivered = false;
  await page.route('**/articles?feed_id=**', async (route) => {
    if (delivered) {
      return route.fulfill({
        status: 503,
        json: { detail: 'Lista indisponível' }
      });
    }
    await releaseList.promise;
    return route.fulfill({
      json: { items: [stale], total: 1, limit: 50, offset: 0, has_more: false }
    });
  });
  await page.route(`**/articles/${library.id}`, (route) =>
    delivered
      ? route.fulfill({ status: 503, json: { detail: 'Detalhe indisponível' } })
      : route.fulfill({ json: { ...stale, read_revision: 2 } })
  );
  await page.route('**/articles/read-all', async (route) => {
    await releaseBatch.promise;
    delivered = true;
    return route.fulfill({
      json: {
        updated: 1,
        updated_article_ids: [library.id],
        updated_article_revisions: { [library.id]: 1 }
      }
    });
  });
  try {
    await page.goto(`/articles?feed=${library.feedId}&article=${library.id}`);
    const mark = readerPane(page).getByRole('button', {
      name: markRead,
      exact: true
    });
    await expect(mark).toBeEnabled();
    await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
    releaseList.resolve();
    await expect(articleRow(page)).toBeVisible();
    releaseBatch.resolve();
    await expect(listPane(page).getByRole('alert')).toContainText(
      'Lista indisponível'
    );
    await expect(articleRow(page)).toBeVisible();
    await expect(mark).toBeEnabled();
  } finally {
    releaseList.resolve();
    releaseBatch.resolve();
  }
});

test('detalhe antigo não desfaz revisão da lista nem inverte a próxima gravação', async ({
  page
}) => {
  const library = await mockLibrary(page);
  const known = makeArticle({ title, read_revision: 2 });
  let synced = false;
  let saved = false;
  await page.route('**/feeds/sync', (route) => {
    synced = true;
    return route.fulfill({ json: { synced: 1, failed: 0, new_articles: 0 } });
  });
  await page.route('**/articles?is_read=false', (route) =>
    route.fulfill({
      json: {
        items: synced ? [] : [known],
        total: synced ? 0 : 1,
        limit: 50,
        offset: 0,
        has_more: false
      }
    })
  );
  await page.route(`**/articles/${library.id}`, (route) =>
    saved
      ? route.fulfill({ status: 503, json: { detail: 'Detalhe indisponível' } })
      : route.fulfill({ json: { ...known, is_read: true, read_revision: 1 } })
  );
  await page.route(`**/articles/${library.id}/read`, (route) => {
    expect(route.request().postDataJSON()).toEqual({ is_read: true });
    saved = true;
    return route.fulfill({
      json: { ...known, is_read: true, read_revision: 3 }
    });
  });

  await page.goto('/articles');
  await articleRow(page).click();
  const staleDetail = page.waitForResponse(`**/articles/${library.id}`);
  await page.getByRole('button', { name: 'Sincronizar' }).click();
  await (await staleDetail).finished();
  await expect(articleRow(page)).toHaveCount(0);
  await readerPane(page)
    .getByRole('button', { name: markRead, exact: true })
    .click();
  await expect(
    readerPane(page).getByRole('button', { name: markUnread })
  ).toBeEnabled();
  expect(saved).toBe(true);
});
