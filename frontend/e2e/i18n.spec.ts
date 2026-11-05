import { expect, test } from '@playwright/test';

test('switches to english and persists the choice', async ({ page }) => {
  await page.goto('/articles');

  await page.getByRole('button', { name: /Idioma/ }).click();
  await page.getByRole('menuitemradio', { name: /English/ }).click();

  await expect(
    page.getByRole('button', { name: 'Unread', exact: true })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sync' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');

  await page.reload();

  await expect(
    page.getByRole('button', { name: 'Unread', exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Language: English/ })
  ).toBeVisible();
});

test('switches to spanish', async ({ page }) => {
  await page.goto('/articles');

  await page.getByRole('button', { name: /Idioma/ }).click();
  await page.getByRole('menuitemradio', { name: /Español/ }).click();

  await expect(
    page.getByRole('button', { name: 'No leídos', exact: true })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sincronizar' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es');
});

test('menu closes with escape and marks the current locale', async ({
  page
}) => {
  await page.goto('/articles');

  const trigger = page.getByRole('button', { name: /Idioma/ });
  await trigger.click();

  await expect(
    page.getByRole('menuitemradio', { name: /Português/ })
  ).toHaveAttribute('aria-checked', 'true');

  await page.keyboard.press('Escape');

  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
