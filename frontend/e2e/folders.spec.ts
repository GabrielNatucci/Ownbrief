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

async function deleteFoldersByName(
  page: import('@playwright/test').Page,
  name: string
) {
  const response = await page.request.get(`${API}/folders`);
  const folders = (await response.json()) as { id: string; name: string }[];
  for (const folder of folders.filter((item) => item.name === name)) {
    await page.request.delete(`${API}/folders/${folder.id}`);
  }
}

test('renames a folder from the sidebar', async ({ page }) => {
  const name = `E2E Ren ${Date.now()}`;
  const renamed = `${name} nova`;
  const folder = await createFolder(page, name);

  try {
    await page.goto('/articles');

    const row = folderRow(page, name);
    await row.getByRole('button', { name: `Renomear: ${name}` }).click();

    const sidebar = page.getByRole('complementary', { name: /Filtros/ });
    const input = sidebar.getByLabel(`Novo nome para ${name}`);
    await expect(input).toHaveValue(name);
    // The row actions give way to the field while editing.
    await expect(
      row.getByRole('button', { name: `Renomear: ${name}` })
    ).toHaveCount(0);

    await input.fill(renamed);
    await input.press('Enter');

    await expect(folderRow(page, renamed)).toBeVisible();
    await expect(input).toHaveCount(0);
  } finally {
    await page.request.delete(`${API}/folders/${folder.id}`);
  }
});

test('reports a duplicated name when renaming', async ({ page }) => {
  const first = `E2E Dup A ${Date.now()}`;
  const second = `E2E Dup B ${Date.now()}`;
  const origin = await createFolder(page, first);
  const target = await createFolder(page, second);

  try {
    await page.goto('/articles');

    await folderRow(page, second)
      .getByRole('button', { name: `Renomear: ${second}` })
      .click();

    const sidebar = page.getByRole('complementary', { name: /Filtros/ });
    const input = sidebar.getByLabel(`Novo nome para ${second}`);
    await input.fill(first);
    await input.press('Enter');

    await expect(sidebar.getByRole('alert')).toContainText(
      'Já existe uma pasta'
    );
    // The field stays open with the rejected value so it can be fixed.
    await expect(input).toHaveValue(first);

    await input.press('Escape');
    await expect(folderRow(page, second)).toBeVisible();
    await expect(sidebar.getByRole('alert')).toHaveCount(0);
  } finally {
    await page.request.delete(`${API}/folders/${target.id}`);
    await page.request.delete(`${API}/folders/${origin.id}`);
  }
});

test('keeps the inline field open when the name is empty', async ({ page }) => {
  const name = `E2E Empty ${Date.now()}`;
  const folder = await createFolder(page, name);

  try {
    await page.goto('/articles');
    const row = folderRow(page, name);
    await row.getByRole('button', { name: `Renomear: ${name}` }).click();

    const sidebar = page.getByRole('complementary', { name: /Filtros/ });
    const input = sidebar.getByLabel(`Novo nome para ${name}`);
    await input.fill('   ');
    await input.press('Enter');

    await expect(sidebar.getByRole('alert')).toContainText('Informe o nome');
    await expect(input).toBeVisible();

    await input.press('Escape');
    await expect(folderRow(page, name)).toBeVisible();
    // Cancelling hands the focus back to the pencil that opened the field.
    await expect(
      row.getByRole('button', { name: `Renomear: ${name}` })
    ).toBeFocused();
  } finally {
    await page.request.delete(`${API}/folders/${folder.id}`);
  }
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

  try {
    await page.goto('/articles');
    const sidebar = page.getByRole('complementary', { name: /Filtros/ });

    await sidebar.getByRole('button', { name: 'Nova pasta' }).click();

    const input = sidebar.getByLabel('Nome da nova pasta');
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute('placeholder', 'Nome da pasta');

    await input.fill(name);
    await input.press('Enter');

    await expect(folderRow(page, name)).toBeVisible();
    await expect(input).toHaveCount(0);
  } finally {
    await deleteFoldersByName(page, name);
  }
});

test('reports a duplicated name when creating', async ({ page }) => {
  const name = `E2E Dup New ${Date.now()}`;
  const existing = await createFolder(page, name);

  try {
    await page.goto('/articles');
    const sidebar = page.getByRole('complementary', { name: /Filtros/ });
    await sidebar.getByRole('button', { name: 'Nova pasta' }).click();

    const input = sidebar.getByLabel('Nome da nova pasta');
    await input.fill(name);
    await input.press('Enter');

    await expect(sidebar.getByRole('alert')).toContainText(
      'Já existe uma pasta'
    );
    await expect(input).toHaveValue(name);

    await input.press('Escape');
    await expect(sidebar.getByLabel('Nome da nova pasta')).toHaveCount(0);
  } finally {
    await page.request.delete(`${API}/folders/${existing.id}`);
  }
});

test('rejects an empty name in the create row', async ({ page }) => {
  await page.goto('/articles');
  const sidebar = page.getByRole('complementary', { name: /Filtros/ });

  await sidebar.getByRole('button', { name: 'Nova pasta' }).click();
  const input = sidebar.getByLabel('Nome da nova pasta');
  await input.press('Enter');

  await expect(sidebar.getByRole('alert')).toContainText('Informe o nome');
  await expect(input).toBeVisible();

  await input.press('Escape');
  await expect(sidebar.getByLabel('Nome da nova pasta')).toHaveCount(0);
  // Cancelling hands the focus back to the plus that opened the row.
  await expect(
    sidebar.getByRole('button', { name: 'Nova pasta' })
  ).toBeFocused();
});

test('leaves an empty draft row without complaining', async ({ page }) => {
  await page.goto('/articles');
  const sidebar = page.getByRole('complementary', { name: /Filtros/ });

  await sidebar.getByRole('button', { name: 'Nova pasta' }).click();
  await expect(sidebar.getByLabel('Nome da nova pasta')).toBeVisible();

  await sidebar.getByRole('heading', { name: 'Pastas' }).click();

  await expect(sidebar.getByLabel('Nome da nova pasta')).toHaveCount(0);
  await expect(sidebar.getByRole('alert')).toHaveCount(0);
});
