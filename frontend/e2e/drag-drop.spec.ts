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

// The feed row also renders a "Remove from folder" action, so anchor the
// accessible-name match on the feed title instead of matching it anywhere.
function feedName(title: string) {
  return new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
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
    .getByRole('button', { name: feedName(feed?.title ?? '') });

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

test('a feed can be removed from its folder from the sidebar', async ({
  page
}) => {
  const name = `E2E Remove ${Date.now()}`;
  const folder = await createFolder(page, name);

  const feeds = (await (await page.request.get(`${API}/feeds`)).json()) as {
    id: string;
    title: string;
    folder_id: string | null;
  }[];
  const feed = feeds[0];
  if (!feed) throw new Error('E2E setup needs at least one seeded feed');

  const originalFolderId = feed.folder_id;

  try {
    const moved = await page.request.patch(`${API}/feeds/${feed.id}`, {
      data: { folder_id: folder.id }
    });
    expect(moved.ok()).toBeTruthy();

    await page.goto('/articles');
    await expect(
      page
        .getByRole('complementary', { name: /Filtros/ })
        .getByRole('region', { name: 'Feeds' })
        .getByRole('button', { name: `Remover da pasta: ${feed.title}` })
    ).toHaveCount(0);

    await page.goto(`/articles?folder=${folder.id}`);

    await page
      .getByRole('complementary', { name: /Filtros/ })
      .getByRole('region', { name: 'Feeds' })
      .getByRole('button', { name: `Remover da pasta: ${feed.title}` })
      .click();

    await expect
      .poll(async () => {
        const response = await page.request.get(`${API}/feeds/${feed.id}`);
        const body = (await response.json()) as { folder_id: string | null };
        return body.folder_id;
      })
      .toBeNull();
  } finally {
    await page.request.patch(`${API}/feeds/${feed.id}`, {
      data: { folder_id: originalFolderId ?? null }
    });
    await page.request.delete(`${API}/folders/${folder.id}`);
  }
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
