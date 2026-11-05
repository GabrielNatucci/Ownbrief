import { expect, test } from '@playwright/test';

async function openFirstArticle(page: import('@playwright/test').Page) {
  await page.goto('/articles');
  const list = page.getByRole('list', { name: 'Lista de artigos' });
  await expect(list.getByRole('listitem').first()).toBeVisible();
  await list.getByRole('listitem').first().getByRole('button').first().click();
  await expect(page).toHaveURL(/article=/);
}

test('reader shows title, source, author and reading time', async ({
  page
}) => {
  await openFirstArticle(page);

  const reader = page.getByRole('main', { name: 'Leitura' });
  await expect(reader.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(reader.getByText(/min de leitura/)).toBeVisible();
  await expect(reader.getByText(/via HTTPS/)).toBeVisible();

  const paragraphs = reader.locator('article p');
  expect(await paragraphs.count()).toBeGreaterThan(0);
  const first = (await paragraphs.first().innerText()).length;
  expect(first).toBeGreaterThan(40);
  await expect(
    reader.getByRole('button', { name: /Copiar Link do Artigo/ })
  ).toBeVisible();
});

test('reader favorite toggle updates the list star', async ({ page }) => {
  await openFirstArticle(page);

  const reader = page.getByRole('main', { name: 'Leitura' });
  const favorite = reader.getByRole('button', { name: /favoritos/ });
  const before = await favorite.getAttribute('aria-pressed');

  await favorite.click();
  await expect(favorite).toHaveAttribute(
    'aria-pressed',
    before === 'true' ? 'false' : 'true'
  );

  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', before ?? 'false');
});

test('text size control cycles the body scale', async ({ page }) => {
  await openFirstArticle(page);

  const control = page.getByRole('button', { name: /Tamanho do texto/ });
  const initial = await control.getAttribute('aria-label');

  await control.click();
  await expect(control).not.toHaveAttribute('aria-label', initial ?? '');
});

test('copy link gives feedback', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openFirstArticle(page);

  const copy = page.getByRole('button', { name: /Copiar Link do Artigo/ });
  await copy.click();

  await expect(
    page.getByRole('button', { name: 'Link copiado' })
  ).toBeVisible();
});

test('deep link opens an article outside the current page', async ({
  page
}) => {
  const response = await page.request.get(
    'http://127.0.0.1:8000/api/v1/articles?limit=1&offset=60'
  );
  const body = (await response.json()) as {
    items: { id: string; title: string }[];
  };
  const target = body.items[0];
  expect(target).toBeDefined();

  await page.goto(`/articles?article=${target?.id}`);

  const reader = page.getByRole('main', { name: 'Leitura' });
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
    target?.title ?? ''
  );
});
