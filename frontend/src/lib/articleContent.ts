export interface InlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  href?: string;
}

export type ContentBlock =
  | { type: 'paragraph'; spans: InlineSpan[] }
  | { type: 'heading'; level: 2 | 3 | 4; spans: InlineSpan[] }
  | { type: 'list'; ordered: boolean; items: InlineSpan[][] }
  | { type: 'quote'; spans: InlineSpan[] }
  | { type: 'code'; text: string }
  | { type: 'image'; src: string; alt: string }
  | { type: 'divider' };

const DROPPED =
  'script, style, iframe, object, embed, form, button, noscript, svg';

const BLOCK_CONTAINERS = new Set([
  'P',
  'DIV',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
  'MAIN'
]);

const HEADINGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  middot: '·',
  bull: '•',
  deg: '°',
  times: '×',
  minus: '−',
  copy: '©',
  reg: '®',
  trade: '™'
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const hex = entity[1]?.toLowerCase() === 'x';
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function safeUrl(raw: string | null, baseUrl?: string): string | undefined {
  if (!raw) {
    return undefined;
  }

  const value = raw.trim();

  try {
    const url = new URL(value, baseUrl ?? undefined);
    if (['http:', 'https:', 'mailto:'].includes(url.protocol)) {
      return url.toString();
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function textSpans(node: Node, baseUrl?: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const push = (span: InlineSpan) => {
    if (span.text) {
      spans.push(span);
    }
  };

  const visit = (
    current: Node,
    flags: { bold?: boolean; italic?: boolean; code?: boolean; href?: string }
  ) => {
    for (const child of current.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        push({ text: decodeEntities(child.textContent ?? ''), ...flags });
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) {
        continue;
      }

      const element = child as HTMLElement;
      const tag = element.tagName;

      if (tag === 'BR') {
        push({ text: ' ', ...flags });
        continue;
      }

      const next = { ...flags };
      if (tag === 'B' || tag === 'STRONG') next.bold = true;
      if (tag === 'I' || tag === 'EM') next.italic = true;
      if (tag === 'CODE' || tag === 'KBD' || tag === 'SAMP') next.code = true;
      if (tag === 'A') {
        const href = safeUrl(element.getAttribute('href'), baseUrl);
        if (href) next.href = href;
      }
      if (tag === 'IMG') {
        continue;
      }

      visit(element, next);
    }
  };

  visit(node, {});
  return normalizeSpans(spans);
}

function normalizeSpans(spans: InlineSpan[]): InlineSpan[] {
  const cleaned: InlineSpan[] = [];
  for (const span of spans) {
    const text = span.text.replace(/\s+/g, ' ');
    if (!text.trim() && cleaned.length === 0) {
      continue;
    }
    const previous = cleaned[cleaned.length - 1];
    if (
      previous &&
      !previous.href &&
      !span.href &&
      previous.bold === span.bold &&
      previous.italic === span.italic &&
      previous.code === span.code
    ) {
      previous.text += text;
      continue;
    }
    cleaned.push({ ...span, text });
  }
  return cleaned
    .map((span) => ({ ...span, text: span.text.trim() }))
    .filter((s) => s.text);
}

function firstImage(
  element: HTMLElement,
  baseUrl?: string
): ContentBlock | null {
  const images = [...element.querySelectorAll('img')];
  const image = images.find(
    (img) => (img.getAttribute('src') ?? img.getAttribute('data-src')) !== null
  );
  if (!image) {
    return null;
  }
  const src = safeUrl(
    image.getAttribute('src') ?? image.getAttribute('data-src'),
    baseUrl
  );
  return src
    ? { type: 'image', src, alt: image.getAttribute('alt') ?? '' }
    : null;
}

function collect(
  node: ParentNode,
  blocks: ContentBlock[],
  baseUrl?: string
): void {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = decodeEntities(child.textContent ?? '').trim();
      if (text) {
        blocks.push({ type: 'paragraph', spans: [{ text }] });
      }
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    const element = child as HTMLElement;
    const tag = element.tagName;

    if (tag === 'IMG') {
      const image = firstImage(element, baseUrl);
      if (image) blocks.push(image);
      continue;
    }

    if (HEADINGS.has(tag)) {
      const spans = textSpans(element, baseUrl);
      if (spans.length) {
        const level = tag === 'H1' || tag === 'H2' ? 2 : tag === 'H3' ? 3 : 4;
        blocks.push({ type: 'heading', level, spans });
      }
      continue;
    }

    if (tag === 'UL' || tag === 'OL') {
      const items = [...element.querySelectorAll('li')]
        .map((item) => textSpans(item, baseUrl))
        .filter((spans) => spans.length > 0);
      if (items.length) {
        blocks.push({ type: 'list', ordered: tag === 'OL', items });
      }
      continue;
    }

    if (tag === 'BLOCKQUOTE') {
      const spans = textSpans(element, baseUrl);
      if (spans.length) blocks.push({ type: 'quote', spans });
      continue;
    }

    if (tag === 'PRE') {
      const text = (element.textContent ?? '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (text) blocks.push({ type: 'code', text });
      continue;
    }

    if (tag === 'HR') {
      blocks.push({ type: 'divider' });
      continue;
    }

    if (tag === 'FIGURE') {
      const image = firstImage(element, baseUrl);
      if (image) blocks.push(image);
      const caption = element.querySelector('figcaption');
      if (caption) {
        const spans = textSpans(caption, baseUrl);
        if (spans.length) blocks.push({ type: 'paragraph', spans });
      }
      continue;
    }

    if (tag === 'TABLE') {
      for (const row of element.querySelectorAll('tr')) {
        const cells = [...row.querySelectorAll('th, td')]
          .map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        if (cells.length) {
          blocks.push({
            type: 'paragraph',
            spans: [{ text: cells.join(' — ') }]
          });
        }
      }
      continue;
    }

    if (BLOCK_CONTAINERS.has(tag) || tag === 'BR') {
      const image = firstImage(element, baseUrl);
      const spans = textSpans(element, baseUrl);
      if (spans.length) {
        blocks.push({ type: 'paragraph', spans });
      } else if (image) {
        blocks.push(image);
      }
      continue;
    }

    collect(element, blocks, baseUrl);
  }
}

function fromPlainText(value: string): ContentBlock[] {
  return decodeEntities(value)
    .split(/\n{2,}/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((text) => ({ type: 'paragraph', spans: [{ text }] }));
}

export function parseArticleContent(
  html: string | null | undefined,
  baseUrl?: string
): ContentBlock[] {
  if (!html || !html.trim()) {
    return [];
  }

  if (!html.includes('<')) {
    return fromPlainText(html);
  }

  const document = new DOMParser().parseFromString(html, 'text/html');
  for (const node of document.querySelectorAll(DROPPED)) {
    node.remove();
  }

  const blocks: ContentBlock[] = [];
  collect(document.body, blocks, baseUrl);
  return blocks;
}

export function plainText(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return decodeEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}
