import { expect, test } from '@playwright/test';

test('tablet: sidebar is a drawer toggled from the header', async ({
  page
}) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/articles');

  const toggle = page.getByRole('button', { name: /painel/ });
  const sidebar = page.getByRole('complementary', {
    name: 'Filtros, feeds e pastas'
  });

  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const closed = await sidebar.boundingBox();
  expect(closed?.x ?? 0).toBeLessThan(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect
    .poll(async () => (await sidebar.boundingBox())?.x ?? -1)
    .toBeGreaterThanOrEqual(0);

  await page.getByRole('button', { name: 'Fechar menu' }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('tablet: choosing a filter closes the drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/articles');

  await page.getByRole('button', { name: /painel/ }).click();
  await page
    .getByRole('complementary', { name: 'Filtros, feeds e pastas' })
    .getByRole('button', { name: /Favoritos/ })
    .click();

  await expect(page.getByRole('button', { name: /painel/ })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
});

test('mobile: reader replaces the list and back returns', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await page.goto('/articles');

  const list = page.getByRole('region', { name: 'Artigos' });
  const reader = page.getByRole('main', { name: 'Leitura' });

  await expect(list).toBeVisible();
  await expect(reader).toBeHidden();

  await list.getByRole('listitem').first().getByRole('button').first().click();

  await expect(reader).toBeVisible();
  await expect(list).toBeHidden();

  await page.getByRole('button', { name: 'Voltar para a lista' }).click();

  await expect(list).toBeVisible();
  await expect(reader).toBeHidden();
  await expect(page).not.toHaveURL(/article=/);
});
