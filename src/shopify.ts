import { FALLBACK_PRODUCT_CAP, REQUEST_GAP_MS } from './config';

/** Normalised product. Prices are integer cents. */
export interface Variant {
  id: number;
  title: string;
  sku: string;
  options: string[];
  price: number;
  compareAt: number;
  available: boolean;
}

export interface Product {
  id: number;
  title: string;
  handle: string;
  vendor: string;
  type: string;
  publishedAt: string;
  image: string;
  variants: Variant[];
}

export interface ProductResult {
  products: Product[];
  /** true when /products.json was blocked and we scraped a capped subset instead. */
  limited: boolean;
}

export interface FetchResponse {
  ok: boolean;
  status: number;
  contentType: string;
  text: string;
}

/** Fetches a URL and returns its body as text. Never throws for HTTP errors. */
export type FetchText = (url: string) => Promise<FetchResponse>;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Wraps a FetchText so consecutive requests are at least `gapMs` apart.
 * Every request in the extension goes through one of these.
 */
export function politeFetcher(fetchText: FetchText, gapMs = REQUEST_GAP_MS, wait = sleep): FetchText {
  let last = 0;
  let queue: Promise<unknown> = Promise.resolve();
  return (url) => {
    const run = queue.then(async () => {
      const delta = Date.now() - last;
      if (last && delta < gapMs) await wait(gapMs - delta);
      try {
        return await fetchText(url);
      } finally {
        last = Date.now();
      }
    });
    queue = run.catch(() => undefined);
    return run;
  };
}

/** FetchText backed by the global fetch (service worker / extension pages with host permission). */
export const nativeFetchText: FetchText = async (url) => {
  try {
    const r = await fetch(url, { credentials: 'omit', headers: { Accept: 'application/json, text/html' } });
    return { ok: r.ok, status: r.status, contentType: r.headers.get('content-type') ?? '', text: await r.text() };
  } catch {
    return { ok: false, status: 0, contentType: '', text: '' };
  }
};

export const toCents = (v: unknown): number => {
  if (typeof v === 'number') return Math.round(v);
  if (typeof v === 'string' && v.trim() !== '') {
    const n = parseFloat(v);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }
  return 0;
};

type Raw = Record<string, any>;

function parseJson(res: FetchResponse): Raw | null {
  if (!res.ok) return null;
  try {
    const data = JSON.parse(res.text);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/** /products.json product (prices are decimal strings). */
export function normalizeJsonProduct(p: Raw): Product {
  const variants: Raw[] = Array.isArray(p.variants) ? p.variants : [];
  return {
    id: Number(p.id),
    title: String(p.title ?? ''),
    handle: String(p.handle ?? ''),
    vendor: String(p.vendor ?? ''),
    type: String(p.product_type ?? ''),
    publishedAt: String(p.published_at ?? p.created_at ?? ''),
    image: String(p.images?.[0]?.src ?? ''),
    variants: variants.map((v) => ({
      id: Number(v.id),
      title: String(v.title ?? ''),
      sku: String(v.sku ?? ''),
      options: [v.option1, v.option2, v.option3].filter((o) => o != null).map(String),
      price: toCents(v.price),
      compareAt: toCents(v.compare_at_price),
      available: v.available !== false,
    })),
  };
}

/** /products/<handle>.js product (prices are integer cents). */
export function normalizeJsProduct(p: Raw): Product {
  const variants: Raw[] = Array.isArray(p.variants) ? p.variants : [];
  const img = String(p.featured_image ?? p.images?.[0] ?? '');
  return {
    id: Number(p.id),
    title: String(p.title ?? ''),
    handle: String(p.handle ?? ''),
    vendor: String(p.vendor ?? ''),
    type: String(p.type ?? ''),
    publishedAt: String(p.published_at ?? p.created_at ?? ''),
    image: img.startsWith('//') ? 'https:' + img : img,
    variants: variants.map((v) => ({
      id: Number(v.id),
      title: String(v.title ?? ''),
      sku: String(v.sku ?? ''),
      options: Array.isArray(v.options) ? v.options.map(String) : [],
      price: typeof v.price === 'number' ? v.price : toCents(v.price),
      compareAt: typeof v.compare_at_price === 'number' ? v.compare_at_price : toCents(v.compare_at_price),
      available: v.available !== false,
    })),
  };
}

/**
 * Product handles in the order they first appear in an HTML page.
 * Used for /collections/all (fallback) and the best-selling sort.
 */
export function parseProductHandles(html: string): string[] {
  const seen = new Set<string>();
  const re = /href\s*=\s*["']([^"']*?)\/products\/([^"'/?#\s]+)/gi;
  for (const m of html.matchAll(re)) {
    let handle = m[2];
    try {
      handle = decodeURIComponent(handle);
    } catch {
      /* keep raw */
    }
    handle = handle.replace(/\.(js|json|oembed)$/i, '').toLowerCase();
    if (handle) seen.add(handle);
  }
  return [...seen];
}

export type Progress = (msg: string) => void;

const MAX_PAGES = 100;

/**
 * All products of a store. Paginates /products.json until an empty page.
 * If the endpoint is blocked, scrapes /collections/all and fetches up to
 * FALLBACK_PRODUCT_CAP products via /products/<handle>.js.
 */
export async function fetchProducts(origin: string, get: FetchText, onProgress?: Progress): Promise<ProductResult> {
  const products: Product[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    onProgress?.(`Loading products, page ${page}…`);
    const data = parseJson(await get(`${origin}/products.json?limit=250&page=${page}`));
    if (!data || !Array.isArray(data.products)) {
      if (page === 1) return fetchProductsFallback(origin, get, onProgress);
      break; // a later page failing: keep what we have
    }
    if (data.products.length === 0) break;
    products.push(...data.products.map(normalizeJsonProduct));
  }
  return { products, limited: false };
}

async function fetchProductsFallback(origin: string, get: FetchText, onProgress?: Progress): Promise<ProductResult> {
  const handles: string[] = [];
  for (let page = 1; page <= 5 && handles.length < FALLBACK_PRODUCT_CAP; page++) {
    const res = await get(`${origin}/collections/all?page=${page}`);
    if (!res.ok) break;
    const found = parseProductHandles(res.text).filter((h) => !handles.includes(h));
    if (!found.length) break;
    handles.push(...found);
  }
  const products: Product[] = [];
  for (const [i, h] of handles.slice(0, FALLBACK_PRODUCT_CAP).entries()) {
    onProgress?.(`Limited mode: product ${i + 1} of ${Math.min(handles.length, FALLBACK_PRODUCT_CAP)}…`);
    const data = parseJson(await get(`${origin}/products/${encodeURIComponent(h)}.js`));
    if (data && data.id != null) products.push(normalizeJsProduct(data));
  }
  return { products, limited: true };
}

/** Best-selling handles in rank order (top `limit`). */
export async function fetchBestsellers(origin: string, get: FetchText, limit = 30): Promise<string[]> {
  const handles: string[] = [];
  for (let page = 1; page <= 3 && handles.length < limit; page++) {
    const res = await get(`${origin}/collections/all?sort_by=best-selling&page=${page}`);
    if (!res.ok) break;
    const found = parseProductHandles(res.text).filter((h) => !handles.includes(h));
    if (!found.length) break;
    handles.push(...found);
  }
  return handles.slice(0, limit);
}

// ---------- stats ----------

export const minPrice = (p: Product) => (p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : 0);
export const maxPrice = (p: Product) => (p.variants.length ? Math.max(...p.variants.map((v) => v.price)) : 0);
export const maxCompareAt = (p: Product) => Math.max(0, ...p.variants.map((v) => v.compareAt));

export interface StoreStats {
  count: number;
  min: number;
  max: number;
  avg: number;
  newest: Product[];
}

export function storeStats(products: Product[]): StoreStats {
  const prices = products.filter((p) => p.variants.length).map(minPrice);
  const newest = [...products].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 10);
  return {
    count: products.length,
    min: prices.length ? Math.min(...prices) : 0,
    max: products.length ? Math.max(0, ...products.map(maxPrice)) : 0,
    avg: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0,
    newest,
  };
}

/** Monday 00:00 UTC of the week containing `d`, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/** Products launched per week for the last `weeks` weeks, oldest first. */
export function launchesPerWeek(products: Product[], weeks = 12, now = new Date()): { week: string; count: number }[] {
  const buckets = new Map<string, number>();
  const start = new Date(now);
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() - i * 7);
    buckets.set(weekStart(d), 0);
  }
  for (const p of products) {
    const d = new Date(p.publishedAt);
    if (isNaN(d.getTime())) continue;
    const w = weekStart(d);
    if (buckets.has(w)) buckets.set(w, buckets.get(w)! + 1);
  }
  return [...buckets].map(([week, count]) => ({ week, count }));
}

export function formatMoney(cents: number, currency?: string): string {
  const v = cents / 100;
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(v);
    } catch {
      /* unknown currency code */
    }
  }
  return v.toFixed(2);
}

// ---------- in-page inspection (runs in the MAIN world) ----------

export interface PageInfo {
  url: string;
  hasShopifyGlobal: boolean;
  hasShopifyCdn: boolean;
  shop: string;
  currency: string;
  theme: { name: string; id: number | null; themeStoreId: number | null; schemaName: string; schemaVersion: string; role: string } | null;
  html: string;
  globals: string[];
}

/**
 * Injected with chrome.scripting.executeScript({ world: 'MAIN' }).
 * Must be self-contained: no imports or closures.
 */
export function inspectPage(globalNames: string[]): PageInfo {
  const w = window as any;
  const S = w.Shopify;
  const t = S && S.theme;
  const html = document.documentElement.outerHTML;
  return {
    url: location.href,
    hasShopifyGlobal: !!S,
    hasShopifyCdn: /cdn\.shopify\.com|\/cdn\/shop\//.test(html),
    shop: (S && S.shop) || '',
    currency: (S && S.currency && S.currency.active) || '',
    theme: t
      ? {
          name: String(t.name || ''),
          id: t.id ?? null,
          themeStoreId: t.theme_store_id ?? null,
          schemaName: String(t.schema_name || ''),
          schemaVersion: String(t.schema_version || ''),
          role: String(t.role || ''),
        }
      : null,
    html: html.length > 2_000_000 ? html.slice(0, 2_000_000) : html,
    globals: globalNames.filter((g) => {
      try {
        return typeof w[g] !== 'undefined';
      } catch {
        return false;
      }
    }),
  };
}

/** Injected into the page (ISOLATED world) to make same-origin requests. Self-contained. */
export async function pageFetch(url: string): Promise<FetchResponse> {
  try {
    const r = await fetch(url, { credentials: 'omit', headers: { Accept: 'application/json, text/html' } });
    return { ok: r.ok, status: r.status, contentType: r.headers.get('content-type') || '', text: await r.text() };
  } catch {
    return { ok: false, status: 0, contentType: '', text: '' };
  }
}
