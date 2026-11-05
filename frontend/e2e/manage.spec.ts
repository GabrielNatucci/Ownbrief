import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';

test('invalid url is rejected with a readable message', async ({ page }) => {
  await page.goto('/manage/feeds');

  await page.getByLabel('URL do feed').fill('not-a-url');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  await expect(page.getByRole('alert')).toContainText('URL inválida');
});

test('duplicated url is reported as conflict', async ({ page }) => {
  const response = await page.request.get(`${API}/feeds`);
  const feeds = (await response.json()) as { url: string }[];

  await page.goto('/manage/feeds');
  await page.getByLabel('URL do feed').fill(feeds[0]?.url ?? '');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  await expect(page.getByRole('alert')).toContainText('já está cadastrado');
});

test('creates, renames and deletes a folder', async ({ page }) => {
  const name = `E2E ${Date.now()}`;
  const renamed = `${name} renomeada`;

  await page.goto('/manage/folders');
  await page.getByLabel('Nome da nova pasta').fill(name);
  await page.getByRole('button', { name: 'Criar pasta' }).click();

  const row = page.getByRole('listitem').filter({ hasText: name });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Renomear' }).click();
  await row.getByRole('textbox').fill(renamed);
  await row.getByRole('button', { name: 'Salvar' }).click();

  const renamedRow = page.getByRole('listitem').filter({ hasText: renamed });
  await expect(renamedRow).toBeVisible();

  await renamedRow.getByRole('button', { name: 'Excluir' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('será removida');
  await dialog.getByRole('button', { name: 'Excluir' }).click();

  await expect(
    page.getByRole('listitem').filter({ hasText: renamed })
  ).toHaveCount(0);
});

test('cancel keeps the folder', async ({ page }) => {
  const name = `E2E Keep ${Date.now()}`;

  await page.goto('/manage/folders');
  await page.getByLabel('Nome da nova pasta').fill(name);
  await page.getByRole('button', { name: 'Criar pasta' }).click();

  const row = page.getByRole('listitem').filter({ hasText: name });
  await row.getByRole('button', { name: 'Excluir' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancelar' })
    .click();

  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Excluir' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Excluir' })
    .click();
  await expect(
    page.getByRole('listitem').filter({ hasText: name })
  ).toHaveCount(0);
});

test('moves a feed to a folder', async ({ page }) => {
  const folderResponse = await page.request.post(`${API}/folders`, {
    data: { name: `E2E Move ${Date.now()}` }
  });
  const folder = (await folderResponse.json()) as { id: string; name: string };

  const feedsResponse = await page.request.get(`${API}/feeds`);
  const feeds = (await feedsResponse.json()) as {
    id: string;
    title: string;
    folder_id: string | null;
    url: string;
  }[];
  const feed = feeds[0];
  expect(feed).toBeDefined();

  await page.goto('/manage/feeds');
  const row = page.locator('tr').filter({ hasText: feed?.title ?? '' });
  await row.getByLabel(`Pasta de ${feed?.title}`).selectOption({
    label: folder.name
  });

  await expect
    .poll(async () => {
      const response = await page.request.get(`${API}/feeds/${feed?.id}`);
      const body = (await response.json()) as { folder_id: string | null };
      return body.folder_id;
    })
    .toBe(folder.id);

  await page.request.patch(`${API}/feeds/${feed?.id}`, {
    data: { folder_id: null }
  });
  await page.request.delete(`${API}/folders/${folder.id}`);
});
