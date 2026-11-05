import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/articles');
});

test('sidebar shows counters from stats', async ({ page }) => {
  const sidebar = page.getByRole('complementary', {
    name: 'Filtros, feeds e pastas',
  });

  await expect(sidebar.getByRole('heading', { name: 'Filtros' })).toBeVisible();
  await expect(sidebar.getByRole('heading', { name: 'Feeds' })).toBeVisible();
  await expect(sidebar.getByRole('heading', { name: 'Pastas' })).toBeVisible();

  await expect(
    sidebar.getByRole('button', { name: /Todos os Artigos, \d+ artigos/ }),
  ).toBeVisible();
});

test('changing the filter writes it to the url', async ({ page }) => {
  await page
    .getByRole('group', { name: 'Filtro de artigos' })
    .getByRole('button', { name: 'Favoritos' })
    .click();

  await expect(page).toHaveURL(/filter=favorites/);
});

test('search writes the debounced query to the url', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Buscar artigos' }).fill('python');

  await expect(page).toHaveURL(/q=python/, { timeout: 5_000 });
});

test('selecting a feed filters by it and clears on second click', async ({
  page,
}) => {
  const feeds = page
    .getByRole('complementary', { name: 'Filtros, feeds e pastas' })
    .getByRole('region', { name: 'Feeds' });

  const feed = feeds.getByRole('button', { name: /não lidos$/ }).first();
  await feed.click();

  await expect(page).toHaveURL(/feed=/);

  await feed.click();
  await expect(page).not.toHaveURL(/feed=/);
});
