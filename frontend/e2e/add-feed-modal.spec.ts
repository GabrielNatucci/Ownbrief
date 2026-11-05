import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';

async function openModal(page: import('@playwright/test').Page) {
  await page.goto('/articles');
  await page
    .getByRole('complementary', { name: /Filtros|Filters/ })
    .getByRole('button', { name: /Adicionar Feed|Add Feed/ })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test('opens from the sidebar and focuses the url field', async ({ page }) => {
  const dialog = await openModal(page);

  await expect(
    dialog.getByRole('heading', { name: 'Novo Feed' })
  ).toBeVisible();
  await expect(dialog.getByLabel('URL do Feed ou Site')).toBeFocused();
});

test('closes with escape without adding anything', async ({ page }) => {
  const dialog = await openModal(page);

  await page.keyboard.press('Escape');

  await expect(dialog).toHaveCount(0);
});

test('rejects an empty or malformed url', async ({ page }) => {
  const dialog = await openModal(page);
  const submit = dialog.getByRole('button', { name: 'Adicionar Feed' });

  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('Informe a URL');

  await dialog.getByLabel('URL do Feed ou Site').fill('nao-e-url');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('URL inválida');
});

test('reports a duplicated feed from the api', async ({ page }) => {
  const feeds = (await (await page.request.get(`${API}/feeds`)).json()) as {
    url: string;
  }[];
  const duplicate = feeds[0]?.url ?? 'https://example.test/rss';

  const dialog = await openModal(page);
  await dialog.getByLabel('URL do Feed ou Site').fill(duplicate);
  await dialog.getByRole('button', { name: 'Adicionar Feed' }).click();

  await expect(dialog.getByRole('alert')).toContainText('já está cadastrado');
});

test('closes on success and resets on reopen', async ({ page }) => {
  await page.route('**/api/v1/feeds', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        id: '99999999-9999-4999-8999-999999999999',
        title: 'Feed Mockado',
        url: 'https://mock.test/rss',
        site_url: null,
        description: null,
        folder_id: null,
        last_synced_at: null,
        last_error: null,
        created_at: new Date().toISOString()
      })
    });
  });

  const dialog = await openModal(page);
  await dialog.getByLabel('URL do Feed ou Site').fill('https://mock.test/rss');
  await dialog.getByLabel('Nome do Feed').fill('Feed Mockado');
  await dialog.getByRole('button', { name: 'Adicionar Feed' }).click();

  await expect(dialog).toHaveCount(0);

  await page
    .getByRole('complementary', { name: /Filtros|Filters/ })
    .getByRole('button', { name: /Adicionar Feed|Add Feed/ })
    .click();

  await expect(page.getByLabel('URL do Feed ou Site')).toHaveValue('');
});
