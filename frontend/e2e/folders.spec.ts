import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';

async function createFolder(
  page: import('@playwright/test').Page,
  name: string
) {
  const response = await page.request.post(`${API}/folders`, {
    data: { name }
  });
  return (await response.json()) as { id: string; name: string };
}

function folderRow(page: import('@playwright/test').Page, name: string) {
  return page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('listitem')
    .filter({ hasText: name });
}

test('renames a folder from the sidebar', async ({ page }) => {
  const name = `E2E Ren ${Date.now()}`;
  const renamed = `${name} nova`;
  const folder = await createFolder(page, name);

  await page.goto('/articles');
  await folderRow(page, name)
    .getByRole('button', { name: `Renomear: ${name}` })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel(`Novo nome para ${name}`)).toHaveValue(name);
  await dialog.getByLabel(`Novo nome para ${name}`).fill(renamed);
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  await expect(folderRow(page, renamed)).toBeVisible();

  await page.request.delete(`${API}/folders/${folder.id}`);
});

test('reports a duplicated name when renaming', async ({ page }) => {
  const first = `E2E Dup A ${Date.now()}`;
  const second = `E2E Dup B ${Date.now()}`;
  const origin = await createFolder(page, first);
  const target = await createFolder(page, second);

  await page.goto('/articles');
  await folderRow(page, second)
    .getByRole('button', { name: `Renomear: ${second}` })
    .click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(`Novo nome para ${second}`).fill(first);
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  await expect(dialog.getByRole('alert')).toContainText('Já existe uma pasta');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await page.request.delete(`${API}/folders/${target.id}`);
  await page.request.delete(`${API}/folders/${origin.id}`);
});

test('deletes a folder after confirmation', async ({ page }) => {
  const name = `E2E Del ${Date.now()}`;
  const folder = await createFolder(page, name);

  await page.goto('/articles');
  await folderRow(page, name)
    .getByRole('button', { name: `Excluir pasta: ${name}` })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('será removida');
  await dialog.getByRole('button', { name: 'Excluir' }).click();

  await expect(folderRow(page, name)).toHaveCount(0);

  const response = await page.request.get(`${API}/folders/${folder.id}`);
  expect(response.status()).toBe(404);
});

test('cancel keeps the folder', async ({ page }) => {
  const name = `E2E Keep ${Date.now()}`;
  const folder = await createFolder(page, name);

  await page.goto('/articles');
  const row = folderRow(page, name);
  await row.getByRole('button', { name: `Excluir pasta: ${name}` }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancelar' })
    .click();

  await expect(row).toBeVisible();
  await page.request.delete(`${API}/folders/${folder.id}`);
});

test('creates a folder from the add feed modal', async ({ page }) => {
  const name = `E2E Modal ${Date.now()}`;

  await page.goto('/articles');
  await page.getByRole('button', { name: 'Adicionar Feed' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pasta').selectOption({ label: 'Nova pasta…' });
  await dialog.getByLabel('Nome da nova pasta').fill(name);
  await dialog.getByRole('button', { name: 'Criar pasta' }).click();

  await expect(dialog.getByLabel('Nome da nova pasta')).toHaveCount(0);

  const folders = (await (await page.request.get(`${API}/folders`)).json()) as {
    id: string;
    name: string;
  }[];
  const created = folders.find((folder) => folder.name === name);
  expect(created).toBeDefined();

  await page.keyboard.press('Escape');
  if (created) {
    await page.request.delete(`${API}/folders/${created.id}`);
  }
});

test('creates a folder from the plus in the folders header', async ({
  page
}) => {
  const name = `E2E Plus ${Date.now()}`;

  await page.goto('/articles');
  await page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('button', { name: 'Nova pasta' })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('heading', { name: 'Nova pasta' })
  ).toBeVisible();
  await expect(dialog.getByLabel('Nome da nova pasta')).toHaveValue('');

  await dialog.getByLabel('Nome da nova pasta').fill(name);
  await dialog.getByRole('button', { name: 'Criar pasta' }).click();

  await expect(folderRow(page, name)).toBeVisible();

  const folders = (await (await page.request.get(`${API}/folders`)).json()) as {
    id: string;
    name: string;
  }[];
  const created = folders.find((folder) => folder.name === name);
  if (created) {
    await page.request.delete(`${API}/folders/${created.id}`);
  }
});

test('rejects an empty name in the create dialog', async ({ page }) => {
  await page.goto('/articles');
  await page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('button', { name: 'Nova pasta' })
    .click();

  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Criar pasta' }).click();

  await expect(dialog.getByRole('alert')).toContainText('Informe o nome');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
});
