import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeArticle } from '../../test/fixtures';
import { renderWithProviders as render } from '../../test/render';
import { ArticleRow } from './ArticleRow';

describe('ArticleRow', () => {
  it('renders title, source and excerpt', () => {
    render(
      <ul>
        <ArticleRow
          article={makeArticle()}
          feedTitle="The Verge"
          selected={false}
          onSelect={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </ul>
    );

    expect(screen.getByText('Título de teste')).toBeInTheDocument();
    expect(screen.getByText('The Verge')).toBeInTheDocument();
    expect(screen.getByText(/Resumo do artigo/)).toBeInTheDocument();
    expect(screen.getByText('TV')).toBeInTheDocument();
  });

  it('marks unread rows and hides the dot when read', () => {
    const { container, rerender } = render(
      <ul>
        <ArticleRow
          article={makeArticle({ is_read: false })}
          feedTitle="Feed"
          selected={false}
          onSelect={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </ul>
    );

    expect(container.querySelector('li')).toHaveAttribute(
      'data-unread',
      'true'
    );

    rerender(
      <ul>
        <ArticleRow
          article={makeArticle({ is_read: true })}
          feedTitle="Feed"
          selected={false}
          onSelect={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </ul>
    );

    expect(container.querySelector('li')).not.toHaveAttribute('data-unread');
  });

  it('selects the row and toggles the favorite', async () => {
    const onSelect = vi.fn();
    const onToggleFavorite = vi.fn();

    render(
      <ul>
        <ArticleRow
          article={makeArticle()}
          feedTitle="Feed"
          selected={false}
          onSelect={onSelect}
          onToggleFavorite={onToggleFavorite}
        />
      </ul>
    );

    await userEvent.click(screen.getByText('Título de teste'));
    expect(onSelect).toHaveBeenCalledTimes(1);

    const star = screen.getByRole('button', { name: /favoritos/ });
    expect(star).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(star);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('marks the selected row with aria-current', () => {
    render(
      <ul>
        <ArticleRow
          article={makeArticle()}
          feedTitle="Feed"
          selected
          onSelect={vi.fn()}
          onToggleFavorite={vi.fn()}
        />
      </ul>
    );

    expect(
      screen.getByRole('button', { name: /Título de teste/ })
    ).toHaveAttribute('aria-current', 'true');
  });
});
