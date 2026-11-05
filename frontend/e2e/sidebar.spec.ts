import { expect, test } from '@playwright/test';

test('desktop: the header toggle collapses and restores the sidebar', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/articles');

  const toggle = page.getByRole('button', { name: /painel/ });
  const sidebar = page.getByRole('complementary', {
    name: 'Filtros, feeds e pastas'
  });
  const list = page.getByRole('region', { name: 'Artigos' });

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar).toBeVisible();
  const expandedList = (await list.boundingBox())?.x ?? 0;

  await toggle.click();

  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar).toBeHidden();

  await expect
    .poll(async () => (await list.boundingBox())?.x ?? 0)
    .toBeLessThan(expandedList);

  await toggle.click();

  await expect(sidebar).toBeVisible();
  await expect
    .poll(async () => (await list.boundingBox())?.x ?? -1)
    .toBe(expandedList);
});

test('desktop: a collapsed sidebar stays collapsed after a reload', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/articles');

  await page.getByRole('button', { name: /painel/ }).click();
  await expect(
    page.getByRole('complementary', { name: 'Filtros, feeds e pastas' })
  ).toBeHidden();

  await page.reload();

  await expect(
    page.getByRole('complementary', { name: 'Filtros, feeds e pastas' })
  ).toBeHidden();
});

test('desktop: collapsing with an article open keeps the panes aligned', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/articles');

  const list = page.getByRole('region', { name: 'Artigos' });
  const reader = page.getByRole('main', { name: 'Leitura' });

  await page
    .getByRole('list', { name: 'Lista de artigos' })
    .getByRole('listitem')
    .first()
    .getByRole('button')
    .first()
    .click();

  const before = await reader.boundingBox();

  await page.getByRole('button', { name: /painel/ }).click();

  await expect
    .poll(async () => Math.round((await reader.boundingBox())?.width ?? 0))
    .toBe(Math.round(before?.width ?? 0) + 256);

  const listBox = await list.boundingBox();
  expect(Math.round(listBox?.width ?? 0)).toBe(384);
  expect(Math.round((await reader.boundingBox())?.x ?? -1)).toBe(384);
});
