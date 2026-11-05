-- Deterministic data for the Playwright suite. Safe only on a disposable database.
truncate table articles, feeds, folders cascade;

insert into folders (id, name) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Tecnologia'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Design');

insert into feeds (id, title, url, site_url, description, folder_id, last_synced_at) values
  (
    'bbbbbbbb-0000-4000-8000-000000000001',
    'The Verge',
    'https://www.theverge.com/rss/index.xml',
    'https://www.theverge.com',
    'Notícias de tecnologia',
    'aaaaaaaa-0000-4000-8000-000000000001',
    now()
  ),
  (
    'bbbbbbbb-0000-4000-8000-000000000002',
    'Python Insider',
    'https://blog.python.org/feeds/posts/default?alt=rss',
    'https://blog.python.org',
    'Novidades do Python',
    'aaaaaaaa-0000-4000-8000-000000000002',
    now()
  );

insert into articles (
  id, feed_id, title, link, guid, description, author, content, published_at
)
select
  gen_random_uuid(),
  case when n % 2 = 0
    then 'bbbbbbbb-0000-4000-8000-000000000001'::uuid
    else 'bbbbbbbb-0000-4000-8000-000000000002'::uuid
  end,
  'Artigo de teste ' || n || ' sobre python e rss',
  'https://e2e.test/artigos/' || n,
  'e2e-guid-' || n,
  'Resumo do artigo ' || n || ' com texto suficiente para o corte de duas linhas na lista.',
  'Autor ' || n,
  '<p>Corpo completo do artigo ' || n || ', com conteúdo longo o bastante para o leitor.</p>',
  now() - (n || ' hours')::interval
from generate_series(1, 80) as n;
