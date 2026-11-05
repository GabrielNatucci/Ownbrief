import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders as render } from '../../test/render';
import { Header } from './Header';

function setup(overrides: Partial<React.ComponentProps<typeof Header>> = {}) {
  const props: React.ComponentProps<typeof Header> = {
    filter: 'unread',
    onFilterChange: vi.fn(),
    query: '',
    onQueryChange: vi.fn(),
    onSync: vi.fn(),
    syncing: false,
    ...overrides
  };

  render(<Header {...props} />);
  return props;
}

describe('Header', () => {
  it('marks the active segment and reports changes', async () => {
    const props = setup();

    const active = screen.getByRole('button', { name: 'Não Lidos' });
    expect(active).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Favoritos' }));
    expect(props.onFilterChange).toHaveBeenCalledWith('favorites');
  });

  it('disables sync while syncing', () => {
    setup({ syncing: true });

    expect(
      screen.getByRole('button', { name: /Sincronizando/ })
    ).toBeDisabled();
  });

  it('writes the search query', async () => {
    const props = setup();

    await userEvent.type(screen.getByLabelText('Buscar artigos'), 'rss');

    expect(props.onQueryChange).toHaveBeenCalled();
  });

  it('shows the offline badge', () => {
    setup({ online: false });

    expect(screen.getByText('API offline')).toBeInTheDocument();
  });

  it('disables mark all read when asked', () => {
    setup({ markAllDisabled: true, onMarkAllRead: vi.fn() });

    expect(
      screen.getByRole('button', { name: 'Marcar todos como lidos' })
    ).toBeDisabled();
  });
});
