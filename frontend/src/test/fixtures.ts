import type { Article } from '../api/types';

export function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    feed_id: '22222222-2222-2222-2222-222222222222',
    title: 'Título de teste',
    link: 'https://example.test/1',
    guid: 'guid-1',
    description: 'Resumo do artigo de teste com texto suficiente.',
    author: 'Autora Teste',
    content: null,
    published_at: new Date().toISOString(),
    is_read: false,
    is_favorite: false,
    created_at: new Date().toISOString(),
    ...overrides
  };
}
