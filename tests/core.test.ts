import { describe, expect, it } from 'vitest';
import { diffSnapshots, toSnapshot, type Snapshot, type SnapProduct } from '../src/diff';
import { detectApps, detectPixels, SIGNATURES } from '../src/signatures';
import { toCsv } from '../src/csv';
import {
  fetchBestsellers,
  fetchProducts,
  launchesPerWeek,
  parseProductHandles,
  politeFetcher,
  storeStats,
  type FetchResponse,
  type FetchText,
  type Product,
} from '../src/shopify';

const sp = (o: Partial<SnapProduct> = {}): SnapProduct => ({ h: 'tee', t: 'Tee', p: 2000, c: 0, a: true, d: '2026-01-01', ...o });
const snap = (products: Record<string, SnapProduct>, limited = false): Snapshot => ({ date: '2026-01-01', limited, products });
const types = (prev: Snapshot, next: Snapshot) => diffSnapshots(prev, next).map((c) => c.type).sort();

describe('diffSnapshots', () => {
  it('returns nothing for identical snapshots', () => {
    const s = snap({ 1: sp(), 2: sp({ h: 'hat', t: 'Hat', c: 3000 }) });
    expect(diffSnapshots(s, structuredClone(s))).toEqual([]);
  });

  it('detects new and removed products', () => {
    const changes = diffSnapshots(snap({ 1: sp() }), snap({ 2: sp({ h: 'hat', t: 'Hat' }) }));
    expect(changes).toEqual([
      { type: 'new', id: '2', handle: 'hat', title: 'Hat', to: 2000 },
      { type: 'removed', id: '1', handle: 'tee', title: 'Tee', from: 2000 },
    ]);
  });

  it('detects price up and price down with from/to', () => {
    const up = diffSnapshots(snap({ 1: sp() }), snap({ 1: sp({ p: 2500 }) }));
    expect(up).toEqual([{ type: 'price_up', id: '1', handle: 'tee', title: 'Tee', from: 2000, to: 2500 }]);
    const down = diffSnapshots(snap({ 1: sp() }), snap({ 1: sp({ p: 1500 }) }));
    expect(down).toEqual([{ type: 'price_down', id: '1', handle: 'tee', title: 'Tee', from: 2000, to: 1500 }]);
  });

  it('detects sale start and end from compare-at changes', () => {
    expect(types(snap({ 1: sp() }), snap({ 1: sp({ c: 3000 }) }))).toEqual(['sale_start']);
    expect(types(snap({ 1: sp({ c: 3000 }) }), snap({ 1: sp() }))).toEqual(['sale_end']);
    // compare-at equal to price is not a sale
    expect(types(snap({ 1: sp() }), snap({ 1: sp({ c: 2000 }) }))).toEqual([]);
    // price drop into a sale reports both
    expect(types(snap({ 1: sp() }), snap({ 1: sp({ p: 1500, c: 2000 }) }))).toEqual(['price_down', 'sale_start']);
  });

  it('detects restock and sell-out', () => {
    expect(types(snap({ 1: sp({ a: false }) }), snap({ 1: sp() }))).toEqual(['restock']);
    expect(types(snap({ 1: sp() }), snap({ 1: sp({ a: false }) }))).toEqual(['sellout']);
  });

  it('does not report false new/removed around limited snapshots', () => {
    expect(types(snap({ 1: sp() }), snap({ 2: sp() }, true))).toEqual(['new']);
    expect(types(snap({ 1: sp() }, true), snap({ 2: sp() }))).toEqual(['removed']);
    expect(types(snap({ 1: sp() }, true), snap({ 1: sp({ p: 1 }) }, true))).toEqual(['price_down']);
  });

  it('builds snapshots from products', () => {
    const p: Product = {
      id: 7, title: 'Cap', handle: 'cap', vendor: 'V', type: 'T', publishedAt: '2026-02-01', image: '',
      variants: [
        { id: 1, title: 'S', sku: '', options: ['S'], price: 1500, compareAt: 0, available: false },
        { id: 2, title: 'M', sku: '', options: ['M'], price: 1200, compareAt: 1800, available: true },
      ],
    };
    expect(toSnapshot([p], '2026-02-02', false).products['7']).toEqual({ h: 'cap', t: 'Cap', p: 1200, c: 1800, a: true, d: '2026-02-01' });
  });
});

describe('detectApps', () => {
  it('has at least 40 signatures with unique names', () => {
    expect(SIGNATURES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SIGNATURES.map((s) => s.name)).size).toBe(SIGNATURES.length);
  });

  it('finds apps from script src URLs', () => {
    const html = `<html><head>
      <script async src="https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=AbC"></script>
      <script src="https://cdn.judge.me/widget_preloader.js"></script>
      <script src="//cdn.rebuyengine.com/onsite/js/rebuy.js"></script>
      <script>var urls = ["https:\\/\\/loox.io\\/widget\\/loox.js?shop=x.myshopify.com"];</script>
    </head></html>`;
    expect(detectApps(html).map((a) => a.name).sort()).toEqual(['Judge.me', 'Klaviyo', 'Loox', 'Rebuy']);
  });

  it('finds apps from globals', () => {
    expect(detectApps('<html></html>', ['GorgiasChat']).map((a) => a.name)).toEqual(['Gorgias']);
  });

  it('finds nothing on a plain page', () => {
    const html = `<html><head><script src="/cdn/shop/t/1/assets/theme.js"></script>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>
      <body><h1>Elevare skincare</h1><p>Our routine works.</p></body></html>`;
    expect(detectApps(html, ['Shopify', 'jQuery'])).toEqual([]);
  });
});

describe('detectPixels', () => {
  it('extracts pixel IDs', () => {
    const html = `<script>fbq('init', '1234567890123');ttq.load('C4ABCDEFGHIJK1234567');
      gtag('config', 'AW-123456789'); gtag('config', 'G-ABC123XYZ9');
      pintrk('load', '2612345678901'); snaptr('init', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890');</script>`;
    const byName = Object.fromEntries(detectPixels(html).map((p) => [p.name, p.ids]));
    expect(byName['Meta (Facebook)']).toEqual(['1234567890123']);
    expect(byName['TikTok']).toEqual(['C4ABCDEFGHIJK1234567']);
    expect(byName['Google Ads / GA4']).toEqual(['AW-123456789', 'G-ABC123XYZ9']);
    expect(byName['Pinterest']).toEqual(['2612345678901']);
    expect(byName['Snapchat']).toEqual(['a1b2c3d4-e5f6-7890-abcd-ef1234567890']);
  });

  it('reports a pixel found only by global, and nothing on a clean page', () => {
    expect(detectPixels('<p>hi</p>', ['rdt'])).toEqual([{ name: 'Reddit', ids: [] }]);
    expect(detectPixels('<p>G-SPOT and AW-1</p>')).toEqual([]);
  });
});

describe('toCsv', () => {
  it('escapes commas, quotes, newlines and keeps unicode', () => {
    const csv = toCsv([
      ['title', 'price'],
      ['Tee, black', 10],
      ['The "Best" Hoodie', 20],
      ['Line1\nLine2', null],
      ['Café ☕ 東京', true],
    ]);
    expect(csv).toBe('title,price\r\n"Tee, black",10\r\n"The ""Best"" Hoodie",20\r\n"Line1\nLine2",\r\nCafé ☕ 東京,true');
  });

  it('neutralises formula injection but keeps negative numbers', () => {
    expect(toCsv([['=HYPERLINK("x")', '-5', -5]])).toBe(`"'=HYPERLINK(""x"")",-5,-5`);
  });
});

describe('parseProductHandles (bestsellers)', () => {
  const html = `
    <a href="/products/alpha">Alpha</a>
    <a href="/collections/all/products/beta?variant=1"><img></a>
    <a href='/products/alpha#reviews'>Alpha again</a>
    <a href="https://shop.example.com/products/gamma">Gamma</a>
    <a href="/products/delta.js">x</a>
    <a href="/collections/all">All</a>
    <a href="/products/beta">Beta again</a>`;

  it('keeps first-seen order and removes duplicates', () => {
    expect(parseProductHandles(html)).toEqual(['alpha', 'beta', 'gamma', 'delta']);
  });

  it('fetchBestsellers ranks across pages and caps the list', async () => {
    const pages: Record<string, string> = {
      'https://s.test/collections/all?sort_by=best-selling&page=1': html,
      'https://s.test/collections/all?sort_by=best-selling&page=2': '<a href="/products/beta"></a><a href="/products/eps"></a>',
    };
    const get = fakeFetch(pages);
    expect(await fetchBestsellers('https://s.test', get, 30)).toEqual(['alpha', 'beta', 'gamma', 'delta', 'eps']);
    expect(await fetchBestsellers('https://s.test', get, 2)).toEqual(['alpha', 'beta']);
  });
});

function fakeFetch(routes: Record<string, string | number>, log: string[] = []): FetchText {
  return async (url): Promise<FetchResponse> => {
    log.push(url);
    const r = routes[url];
    if (r === undefined || typeof r === 'number') return { ok: false, status: typeof r === 'number' ? r : 404, contentType: 'text/html', text: 'nope' };
    return { ok: true, status: 200, contentType: r.startsWith('{') ? 'application/json' : 'text/html', text: r };
  };
}

const jsonProduct = (id: number, price = '10.00') => ({
  id, title: `P${id}`, handle: `p${id}`, vendor: 'V', product_type: 'T', published_at: '2026-01-0' + id,
  images: [{ src: 'https://cdn/x.jpg' }],
  variants: [{ id: id * 10, title: 'Default', sku: 'SKU' + id, option1: 'Default', price, compare_at_price: null, available: true }],
});

describe('fetchProducts', () => {
  it('paginates until an empty page', async () => {
    const log: string[] = [];
    const get = fakeFetch(
      {
        'https://s.test/products.json?limit=250&page=1': JSON.stringify({ products: [jsonProduct(1), jsonProduct(2, '24.50')] }),
        'https://s.test/products.json?limit=250&page=2': JSON.stringify({ products: [jsonProduct(3)] }),
        'https://s.test/products.json?limit=250&page=3': JSON.stringify({ products: [] }),
      },
      log,
    );
    const res = await fetchProducts('https://s.test', get);
    expect(res.limited).toBe(false);
    expect(res.products.map((p) => p.id)).toEqual([1, 2, 3]);
    expect(res.products[1].variants[0].price).toBe(2450);
    expect(log).toHaveLength(3);
  });

  it('falls back to scraping when products.json is blocked', async () => {
    const get = fakeFetch({
      'https://s.test/products.json?limit=250&page=1': 401,
      'https://s.test/collections/all?page=1': '<a href="/products/a"></a><a href="/products/b"></a>',
      'https://s.test/products/a.js': JSON.stringify({ id: 1, title: 'A', handle: 'a', type: 'Hat', variants: [{ id: 11, price: 1999, compare_at_price: 2999, available: false, options: ['Red'] }] }),
      'https://s.test/products/b.js': '<html>blocked</html>',
    });
    const res = await fetchProducts('https://s.test', get);
    expect(res.limited).toBe(true);
    expect(res.products).toHaveLength(1);
    expect(res.products[0]).toMatchObject({ id: 1, type: 'Hat', variants: [{ price: 1999, compareAt: 2999, available: false, options: ['Red'] }] });
  });

  it('treats an HTML response (password page) as blocked and never throws', async () => {
    const get = fakeFetch({ 'https://s.test/products.json?limit=250&page=1': '<html>password</html>' });
    await expect(fetchProducts('https://s.test', get)).resolves.toEqual({ products: [], limited: true });
  });
});

describe('politeFetcher', () => {
  it('waits between consecutive requests', async () => {
    const waits: number[] = [];
    const get = politeFetcher(fakeFetch({ a: 'x', b: 'y' }), 1000, async (ms) => void waits.push(ms));
    await Promise.all([get('a'), get('b'), get('a')]);
    expect(waits).toHaveLength(2);
    waits.forEach((w) => expect(w).toBeGreaterThan(900));
  });
});

describe('stats', () => {
  const products = [1, 2, 3].map((i) => ({
    id: i, title: `P${i}`, handle: `p${i}`, vendor: '', type: '', image: '',
    publishedAt: `2026-03-0${i}T10:00:00Z`,
    variants: [{ id: i, title: '', sku: '', options: [], price: i * 1000, compareAt: 0, available: true }],
  }));

  it('computes count, range, average and newest', () => {
    const s = storeStats(products);
    expect(s).toMatchObject({ count: 3, min: 1000, max: 3000, avg: 2000 });
    expect(s.newest.map((p) => p.id)).toEqual([3, 2, 1]);
  });

  it('buckets launches per week', () => {
    const weeks = launchesPerWeek(products, 4, new Date('2026-03-04T00:00:00Z'));
    expect(weeks).toHaveLength(4);
    expect(weeks[3]).toEqual({ week: '2026-03-02', count: 2 });
    expect(weeks[2]).toEqual({ week: '2026-02-23', count: 1 });
  });
});
