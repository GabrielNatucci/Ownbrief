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

test('dragging a feed onto a folder moves it there', async ({ page }) => {
  const name = `E2E Drop ${Date.now()}`;
  const folder = await createFolder(page, name);

  const feeds = (await (await page.request.get(`${API}/feeds`)).json()) as {
    id: string;
    title: string;
    folder_id: string | null;
  }[];
  const feed = feeds[0];
  expect(feed).toBeDefined();

  await page.goto('/articles');

  const feedItem = page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('region', { name: 'Feeds' })
    .getByRole('button', { name: new RegExp(feed?.title ?? '') });

  const folderRow = page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('listitem')
    .filter({ hasText: name });

  await feedItem.dragTo(folderRow);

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

test('the folder highlights while a feed is dragged over it', async ({
  page
}) => {
  const name = `E2E Hover ${Date.now()}`;
  const folder = await createFolder(page, name);

  await page.goto('/articles');

  const feedItem = page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('region', { name: 'Feeds' })
    .getByRole('button')
    .first();

  const folderRow = page
    .getByRole('complementary', { name: /Filtros/ })
    .getByRole('listitem')
    .filter({ hasText: name });

  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await feedItem.dispatchEvent('dragstart', { dataTransfer });
  await folderRow.dispatchEvent('dragover', { dataTransfer });

  await expect
    .poll(() =>
      folderRow.evaluate((element) => getComputedStyle(element).outlineStyle)
    )
    .toBe('dashed');

  await feedItem.dispatchEvent('dragend', { dataTransfer });

  await expect
    .poll(() =>
      folderRow.evaluate((element) => getComputedStyle(element).outlineStyle)
    )
    .toBe('none');

  await page.request.delete(`${API}/folders/${folder.id}`);
});
