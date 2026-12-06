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

test('m toggles the read state of the selected article in the all-articles filter', async ({
  page
}) => {
  await page.goto('/articles?filter=all');
  const row = list(page).getByRole('listitem').first();
  await expect(row).toBeVisible();
  const before = await row.getAttribute('data-unread');

  await rowButton(page).click();
  await page.keyboard.press('m');
  const read = page.getByRole('main', { name: 'Leitura' }).getByRole('button', {
    name: before ? 'Marcar como não lido' : 'Marcar como lido',
    exact: true
  });
  await expect(read).toBeEnabled();
  if (before) await expect(row).not.toHaveAttribute('data-unread', 'true');
  else await expect(row).toHaveAttribute('data-unread', 'true');

  await page.keyboard.press('m');
  if (before) await expect(row).toHaveAttribute('data-unread', 'true');
  else await expect(row).not.toHaveAttribute('data-unread', 'true');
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

test('j keeps the selected article inside the visible list', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.press('j');
  }

  const selected = list(page).locator("[aria-current='true']");

  await expect
    .poll(async () => {
      const box = await selected.boundingBox();
      if (!box) return false;
      return box.y >= 48 && box.y + box.height <= 900;
    })
    .toBe(true);

  const scrollTop = await page.evaluate(
    () =>
      document.querySelector("section[aria-label='Artigos']")?.scrollTop ?? 0
  );
  expect(scrollTop).toBeGreaterThan(0);
});
