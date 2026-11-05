import { expect, test } from '@playwright/test';

test('loads the shell and renders articles from the API', async ({ page }) => {
  await page.goto('/articles');

  const list = page.getByRole('region', { name: 'Artigos' });
  await expect(list).toBeVisible();

  const rows = list.getByRole('listitem');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(0);

  await expect(list.getByText(/^\d+ artigos$/)).toBeVisible();
});

test('shows the shell landmarks', async ({ page }) => {
  await page.goto('/articles');

  await expect(page.getByRole('banner')).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Filtros, feeds e pastas' })
  ).toBeVisible();
  await expect(page.getByRole('main', { name: 'Leitura' })).toBeVisible();
});
