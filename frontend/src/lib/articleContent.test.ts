import { describe, expect, it } from 'vitest';
import { parseArticleContent, plainText } from './articleContent';

describe('parseArticleContent', () => {
  it('returns an empty list without content', () => {
    expect(parseArticleContent(null)).toEqual([]);
    expect(parseArticleContent('   ')).toEqual([]);
  });

  it('keeps headings with a clamped level', () => {
    const blocks = parseArticleContent('<h1>Título</h1><h4>Seção</h4>');

    expect(blocks).toEqual([
      { type: 'heading', level: 2, spans: [{ text: 'Título' }] },
      { type: 'heading', level: 4, spans: [{ text: 'Seção' }] }
    ]);
  });

  it('keeps ordered and unordered lists', () => {
    const blocks = parseArticleContent(
      '<ul><li>um</li><li>dois</li></ul><ol><li>primeiro</li></ol>'
    );

    expect(blocks[0]).toEqual({
      type: 'list',
      ordered: false,
      items: [[{ text: 'um' }], [{ text: 'dois' }]]
    });
    expect(blocks[1]).toMatchObject({ type: 'list', ordered: true });
  });

  it('keeps quotes, code blocks and dividers', () => {
    const blocks = parseArticleContent(
      '<blockquote>citação</blockquote><pre><code>a = 1</code></pre><hr>'
    );

    expect(blocks[0]).toEqual({ type: 'quote', spans: [{ text: 'citação' }] });
    expect(blocks[1]).toEqual({ type: 'code', text: 'a = 1' });
    expect(blocks[2]).toEqual({ type: 'divider' });
  });

  it('keeps links, bold, italic and inline code', () => {
    const blocks = parseArticleContent(
      '<p>Veja <a href="https://example.com/x">o link</a> e <strong>forte</strong> <em>ênfase</em> <code>código</code></p>'
    );

    expect(blocks[0]).toMatchObject({ type: 'paragraph' });
    const spans =
      blocks[0] && blocks[0].type === 'paragraph' ? blocks[0].spans : [];
    expect(spans.some((span) => span.href === 'https://example.com/x')).toBe(
      true
    );
    expect(spans.some((span) => span.bold)).toBe(true);
    expect(spans.some((span) => span.italic)).toBe(true);
    expect(spans.some((span) => span.code)).toBe(true);
  });

  it('drops dangerous urls and markup', () => {
    const blocks = parseArticleContent(
      '<p><a href="javascript:alert(1)">x</a></p><script>alert(1)</script><style>p{}</style>'
    );
    const spans =
      blocks[0] && blocks[0].type === 'paragraph' ? blocks[0].spans : [];

    expect(spans.some((span) => span.href)).toBe(false);
    expect(JSON.stringify(blocks)).not.toContain('alert(1)');
  });

  it('resolves relative images against the article url', () => {
    const blocks = parseArticleContent(
      '<figure><img data-src="/img/foto.jpg" alt="foto"><figcaption>Legenda</figcaption></figure>',
      'https://news.example.com/post/1'
    );

    expect(blocks[0]).toEqual({
      type: 'image',
      src: 'https://news.example.com/img/foto.jpg',
      alt: 'foto'
    });
    expect(blocks[1]).toMatchObject({ type: 'paragraph' });
  });

  it('decodes entities and accepts plain text', () => {
    expect(parseArticleContent('Linha &amp; outra')).toEqual([
      { type: 'paragraph', spans: [{ text: 'Linha & outra' }] }
    ]);
    expect(parseArticleContent('a\n\nb')).toHaveLength(2);
  });
});

describe('plainText', () => {
  it('strips tags and decodes entities', () => {
    expect(plainText('<p>Olá&nbsp;<b>mundo</b> &mdash; fim</p>')).toBe(
      'Olá mundo — fim'
    );
  });

  it('handles empty values', () => {
    expect(plainText(null)).toBe('');
  });
});
