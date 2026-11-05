import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Folder } from '../../api/types';
import { renderWithProviders as render } from '../../test/render';
import { AddFeedForm } from './AddFeedForm';

const FOLDERS: Folder[] = [
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Tecnologia',
    created_at: new Date().toISOString(),
    feeds_count: 0,
    unread_count: 0
  }
];

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: 'erro',
      json: async () => body
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('AddFeedForm', () => {
  it('blocks an empty url without calling the api', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    render(<AddFeedForm folders={FOLDERS} onCreated={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Informe a URL');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reports a duplicated feed', async () => {
    mockFetch(409, { detail: "A feed with URL 'x' already exists" });

    render(<AddFeedForm folders={FOLDERS} onCreated={vi.fn()} />);

    await userEvent.type(
      screen.getByLabelText('URL do feed'),
      'https://a.test/rss'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('já está cadastrado');
    });
  });

  it('reports an invalid document with the api message', async () => {
    mockFetch(400, { detail: 'response is not a valid RSS or Atom document' });

    render(<AddFeedForm folders={FOLDERS} onCreated={vi.fn()} />);

    await userEvent.type(
      screen.getByLabelText('URL do feed'),
      'https://a.test/page'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'not a valid RSS or Atom'
      );
    });
  });

  it('sends the selected folder and reports success', async () => {
    const onCreated = vi.fn();
    mockFetch(201, {
      id: '44444444-4444-4444-4444-444444444444',
      title: 'Feed novo',
      url: 'https://a.test/rss',
      site_url: null,
      description: null,
      folder_id: FOLDERS[0]?.id,
      last_synced_at: null,
      last_error: null,
      created_at: new Date().toISOString()
    });

    render(<AddFeedForm folders={FOLDERS} onCreated={onCreated} />);

    await userEvent.type(
      screen.getByLabelText('URL do feed'),
      'https://a.test/rss'
    );
    await userEvent.selectOptions(
      screen.getByLabelText('Pasta'),
      FOLDERS[0]?.id ?? ''
    );
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText(/Feed novo/)).toBeInTheDocument();
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/feeds'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          url: 'https://a.test/rss',
          folder_id: FOLDERS[0]?.id
        })
      })
    );
  });
});
