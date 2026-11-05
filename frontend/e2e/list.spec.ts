import { expect, test } from '@playwright/test';

function list(page: import('@playwright/test').Page) {
  return page.getByRole('list', { name: 'Lista de artigos' });
}

function rowButton(page: import('@playwright/test').Page) {
  return list(page).getByRole('listitem').first().getByRole('button').first();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/articles');
  await expect(list(page).getByRole('listitem').first()).toBeVisible();
});

test('clicking a row opens it in the reader', async ({ page }) => {
  await rowButton(page).click();

  await expect(page).toHaveURL(/article=/);
  await expect(page.getByRole('main', { name: 'Leitura' })).not.toContainText(
    'Selecione um artigo'
  );
});

test('j and k move the selection', async ({ page }) => {
  await page.keyboard.press('j');
  await expect(page).toHaveURL(/article=/);
  const first = page.url();

  await page.keyboard.press('j');
  await expect(page).not.toHaveURL(first);

  await page.keyboard.press('k');
  await expect(page).toHaveURL(first);
});

test('escape clears the selection', async ({ page }) => {
  await rowButton(page).click();
  await expect(page).toHaveURL(/article=/);

  await page.keyboard.press('Escape');

  await expect(page).not.toHaveURL(/article=/);
  await expect(page.getByRole('main', { name: 'Leitura' })).toContainText(
    'Selecione um artigo'
  );
});

test('m toggles the read state of the selected article', async ({ page }) => {
  const row = list(page).getByRole('listitem').first();
  await expect(row).toHaveAttribute('data-unread', 'true');

  await rowButton(page).click();
  await page.keyboard.press('m');
  await expect(row).not.toHaveAttribute('data-unread', 'true');

  await page.keyboard.press('m');
  await expect(row).toHaveAttribute('data-unread', 'true');
});

test('s toggles the favorite state', async ({ page }) => {
  const star = list(page)
    .getByRole('listitem')
    .first()
    .getByRole('button', { name: /favoritos/ });

  const before = await star.getAttribute('aria-pressed');
  await star.click();
  await expect(star).toHaveAttribute(
    'aria-pressed',
    before === 'true' ? 'false' : 'true'
  );

  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', before ?? 'false');
});
