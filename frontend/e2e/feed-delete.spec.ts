import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';

const FEED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Feed descartável</title>
    <link>https://e2e.test</link>
    <description>Feed servido pelo próprio teste</description>
    <item>
      <title>Notícia que vai sumir</title>
      <link>https://e2e.test/descartavel/1</link>
      <guid>e2e-delete-feed-1</guid>
      <description>Primeiro item do feed temporário.</description>
    </item>
    <item>
      <title>Outra notícia que vai sumir</title>
      <link>https://e2e.test/descartavel/2</link>
      <guid>e2e-delete-feed-2</guid>
      <description>Segundo item do feed temporário.</description>
    </item>
  </channel>
</rss>`;

async function serveFeed(): Promise<{ server: Server; url: string }> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/rss+xml' });
    response.end(FEED_XML);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '0.0.0.0', resolve);
  });

  const { port } = server.address() as AddressInfo;
  // The API runs inside Compose, so the host is reached through the gateway.
  return {
    server,
    url: `http://host.docker.internal:${port}/feed.xml?run=${Date.now()}`
  };
}

test('deletes a feed together with its articles', async ({ page }) => {
  const { server, url } = await serveFeed();

  try {
    const created = await page.request.post(`${API}/feeds`, {
      data: { url }
    });
    expect(created.status()).toBe(201);
    const feed = (await created.json()) as { id: string; title: string };

    await page.goto('/articles');
    const sidebar = page.getByRole('complementary', {
      name: 'Filtros, feeds e pastas'
    });
    const feedRow = sidebar.getByRole('button', {
      name: /^Feed descartável, \d+ não lidos$/
    });
    await expect(feedRow).toBeVisible();

    await feedRow.hover();
    await sidebar
      .getByRole('button', { name: `Excluir feed: ${feed.title}` })
      .click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(feed.title);
    await dialog.getByRole('button', { name: 'Excluir', exact: true }).click();

    await expect(feedRow).toHaveCount(0);

    const remaining = await page.request.get(
      `${API}/articles?feed_id=${feed.id}&limit=1`
    );
    expect(remaining.ok()).toBeTruthy();
    expect((await remaining.json()).total).toBe(0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
