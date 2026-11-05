import { expect, test } from '@playwright/test';

test('toggles dark mode and persists the choice', async ({ page }) => {
  await page.goto('/articles');

  const html = page.locator('html');
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole('button', { name: 'Ativar tema escuro' }).click();

  await expect(html).toHaveClass(/dark/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('theme')))
    .toBe('dark');

  await page.reload();

  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(
    page.getByRole('button', { name: 'Ativar tema claro' })
  ).toBeVisible();
});

test('follows the system preference when nothing is stored', async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/articles');

  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('theme')))
    .toBeNull();
});

test('dark mode keeps the surfaces readable', async ({ page }) => {
  await page.goto('/articles');
  await page.getByRole('button', { name: 'Ativar tema escuro' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  const colors = await page.evaluate(() => {
    const style = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element);
    return {
      body: style('body').backgroundColor,
      text: style('body').color,
      sidebar: style('aside').backgroundColor,
      header: style('header').backgroundColor
    };
  });

  expect(colors.body).toBe('rgb(28, 28, 30)');
  expect(colors.text).toBe('rgb(242, 242, 245)');
  expect(colors.sidebar).toBe('rgb(22, 22, 24)');
  expect(colors.header).toBe('rgb(31, 31, 34)');
});

test('there is a single theme control on screen', async ({ page }) => {
  await page.goto('/articles');

  await expect(page.getByRole('button', { name: /tema/i })).toHaveCount(1);

  // The settings placeholder is gone, so nothing else looks like a theme switch.
  await expect(page.getByRole('button', { name: 'Configurações' })).toHaveCount(
    0
  );
});
