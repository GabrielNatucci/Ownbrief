import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';

// The feed row also renders a "Remove from folder" action, so anchor the
// accessible-name match on the feed title instead of matching it anywhere.
function feedName(title: string) {
  return new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
}

test('mark all read is disabled in the favorites filter', async ({ page }) => {
  await page.goto('/articles?filter=favorites');

  await expect(
    page.getByRole('button', { name: 'Marcar todos como lidos' })
  ).toBeDisabled();
});

test('offline indicator appears when health fails', async ({ page }) => {
  await page.route('**/health', (route) => route.abort());
  await page.goto('/articles');

  await expect(page.getByText('API offline')).toBeVisible();
});

test('mark all read clears the selected feed and can be restored', async ({
  page
}) => {
  const feeds = (await (await page.request.get(`${API}/feeds`)).json()) as {
    id: string;
    title: string;
    unread_count: number;
  }[];
  // Any feed works: prefer one with unread articles, fall back to the first.
  const feed = feeds.find((item) => item.unread_count > 0) ?? feeds[0];
  expect(feed).toBeDefined();

  await page.goto('/articles');
  const feedButton = page
    .getByRole('region', { name: 'Feeds' })
    .getByRole('button', { name: feedName(feed?.title ?? '') });
  await feedButton.click();
  await expect(page).toHaveURL(/feed=/);

  await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();

  await expect
    .poll(async () => {
      const response = await page.request.get(
        `${API}/articles?feed_id=${feed?.id}&is_read=false&limit=1`
      );
      const body = (await response.json()) as { total: number };
      return body.total;
    })
    .toBe(0);

  const listed = (await (
    await page.request.get(`${API}/articles?feed_id=${feed?.id}&limit=200`)
  ).json()) as { items: { id: string }[] };

  for (const article of listed.items) {
    await page.request.patch(`${API}/articles/${article.id}/read`, {
      data: { is_read: false }
    });
  }
});
