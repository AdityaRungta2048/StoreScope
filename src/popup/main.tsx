import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import '../style.css';
import { ALL_SITES, APP_NAME, FREE_EXPORT_LIMIT, FREE_TRACK_LIMIT } from '../config';
import { download, productRows, toCsv, variantRows } from '../csv';
import { canUsePro, getPlan, type Plan } from '../pay';
import {
  fetchBestsellers,
  fetchProducts,
  formatMoney,
  inspectPage,
  launchesPerWeek,
  minPrice,
  pageFetch,
  politeFetcher,
  storeStats,
  type FetchText,
  type PageInfo,
  type ProductResult,
} from '../shopify';
import { ALL_GLOBALS, detectApps, detectPixels } from '../signatures';
import { addTracked, forgetStore, getFeed, getSnapshots, getTracked, type FeedEntry, type TrackedStore } from '../storage';
import { Bars, Feed, Lock, PlanBadge, ProGate, Sparkline, Spinner } from '../ui';

type Tab = 'overview' | 'apps' | 'products' | 'tracking';
const TABS: [Tab, string][] = [
  ['overview', 'Overview'],
  ['apps', 'Apps'],
  ['products', 'Products'],
  ['tracking', 'Tracking'],
];

type PageState =
  | { kind: 'loading' }
  | { kind: 'unsupported'; reason: string }
  | { kind: 'not-shopify'; domain: string }
  | { kind: 'store'; info: PageInfo; origin: string; domain: string; get: FetchText };

const CACHE_MS = 10 * 60 * 1000;

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = (await chrome.storage.session.get(key))[key] as { at: number; value: T } | undefined;
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await load();
  try {
    await chrome.storage.session.set({ [key]: { at: Date.now(), value } });
  } catch {
    /* session quota full: skip caching */
  }
  return value;
}

async function inspectActiveTab(): Promise<PageState> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) {
    return { kind: 'unsupported', reason: 'Open a store website in this tab, then click the icon again.' };
  }
  const tabId = tab.id;
  let info: PageInfo;
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: inspectPage, args: [ALL_GLOBALS] });
    info = res.result as PageInfo;
  } catch {
    return { kind: 'unsupported', reason: 'Chrome does not allow extensions to read this page.' };
  }
  const url = new URL(info.url);
  const get = politeFetcher(async (u) => {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: pageFetch, args: [u] });
    return res.result as Awaited<ReturnType<FetchText>>;
  });
  let isShopify = info.hasShopifyGlobal || info.hasShopifyCdn;
  if (!isShopify) {
    const probe = await get(`${url.origin}/products.json?limit=1`);
    try {
      isShopify = probe.ok && Array.isArray(JSON.parse(probe.text).products);
    } catch {
      isShopify = false;
    }
  }
  if (!isShopify) return { kind: 'not-shopify', domain: url.hostname };
  return { kind: 'store', info, origin: url.origin, domain: url.hostname, get };
}

function App() {
  const [page, setPage] = useState<PageState>({ kind: 'loading' });
  const [plan, setPlan] = useState<Plan>('free');
  const [tab, setTab] = useState<Tab>('overview');
  const [products, setProducts] = useState<ProductResult | null>(null);
  const [progress, setProgress] = useState('Loading products…');
  const [productError, setProductError] = useState('');

  useEffect(() => {
    void getPlan().then(setPlan);
    void chrome.storage.session.get('popupTab').then(({ popupTab }) => {
      if (popupTab !== 'tracking') return;
      setTab('tracking');
      void chrome.storage.session.remove('popupTab');
    });
    inspectActiveTab().then(setPage, () => setPage({ kind: 'unsupported', reason: 'Something went wrong reading this page.' }));
  }, []);

  useEffect(() => {
    if (page.kind !== 'store') return;
    cached(`products:${page.domain}`, () => fetchProducts(page.origin, page.get, setProgress)).then(setProducts, (e) =>
      setProductError(String(e)),
    );
  }, [page]);

  return (
    <div class="popup">
      <header class="top">
        <strong>{APP_NAME}</strong>
        {page.kind === 'store' && <span class="muted ellipsis grow">{page.domain}</span>}
        {page.kind !== 'store' && <span class="grow" />}
        <PlanBadge plan={plan} />
        <button class="btn icon" title="Settings" aria-label="Open settings" onClick={() => void chrome.runtime.openOptionsPage()}>
          ⚙
        </button>
      </header>
      {page.kind === 'loading' && <Spinner text="Inspecting this page…" />}
      {page.kind === 'unsupported' && <Empty title="Nothing to inspect here" text={page.reason} />}
      {page.kind === 'not-shopify' && (
        <Empty title="This isn't a Shopify store" text={`${page.domain} doesn't look like a Shopify storefront. Open a store's homepage or a product page and try again.`} />
      )}
      {page.kind === 'store' && (
        <>
          <nav class="tabs" role="tablist" aria-label="Sections">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                id={`tab-${id}`}
                aria-selected={tab === id}
                aria-controls="panel"
                class={tab === id ? 'tab active' : 'tab'}
                onClick={() => setTab(id)}
                onKeyDown={(e) => {
                  const i = TABS.findIndex((t) => t[0] === id);
                  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                  if (!d) return;
                  const next = TABS[(i + d + TABS.length) % TABS.length][0];
                  setTab(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
                tabIndex={tab === id ? 0 : -1}
              >
                {label}
              </button>
            ))}
          </nav>
          <div class="main" id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {products?.limited && (
              <p class="notice">
                {products.products.length
                  ? `Limited data: this store blocks its product feed, so only the first ${products.products.length} products were read.`
                  : 'This store blocks its product feed, so its products could not be read.'}
              </p>
            )}
            {tab === 'overview' && <Overview page={page} products={products} progress={progress} error={productError} />}
            {tab === 'apps' && <Apps info={page.info} />}
            {tab === 'products' && <Products page={page} plan={plan} products={products} progress={progress} error={productError} />}
            {tab === 'tracking' && <Tracking domain={page.domain} plan={plan} currency={page.info.currency} />}
          </div>
        </>
      )}
    </div>
  );
}

const Empty = ({ title, text }: { title: string; text: string }) => (
  <div class="empty-state">
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      <circle cx="21" cy="21" r="12" fill="none" stroke="currentColor" stroke-width="3" />
      <path d="M30 30l9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
    </svg>
    <h2>{title}</h2>
    <p>{text}</p>
  </div>
);

type StorePage = Extract<PageState, { kind: 'store' }>;

function ProductsLoading({ progress, error }: { progress: string; error: string }) {
  return error ? <p class="error">Could not load products: {error}</p> : <Spinner text={progress} />;
}

function Overview({ page, products, progress, error }: { page: StorePage; products: ProductResult | null; progress: string; error: string }) {
  const { info } = page;
  const pixels = useMemo(() => detectPixels(info.html, info.globals), [info]);
  const stats = useMemo(() => (products ? storeStats(products.products) : null), [products]);
  const money = (c: number) => formatMoney(c, info.currency);
  return (
    <>
      <section class="card">
        <h2>Theme</h2>
        {info.theme ? (
          <dl class="kv">
            <dt>Name</dt>
            <dd>{info.theme.name || '—'}</dd>
            <dt>Schema</dt>
            <dd>{info.theme.schemaName ? `${info.theme.schemaName} ${info.theme.schemaVersion}` : 'Custom / not reported'}</dd>
            <dt>Theme Store ID</dt>
            <dd>
              {info.theme.themeStoreId ? (
                <a href={`https://themes.shopify.com/themes?q=${encodeURIComponent(info.theme.schemaName || info.theme.name)}`} target="_blank" rel="noreferrer">
                  {info.theme.themeStoreId}
                </a>
              ) : (
                'None (custom or unlisted theme)'
              )}
            </dd>
          </dl>
        ) : (
          <p class="empty">Theme details are not exposed on this page.</p>
        )}
      </section>
      <section class="card">
        <h2>Store stats</h2>
        {!stats ? (
          <ProductsLoading progress={progress} error={error} />
        ) : stats.count === 0 ? (
          <p class="empty">No public products found.</p>
        ) : (
          <div class="stats">
            <div>
              <b>{stats.count.toLocaleString()}</b>
              <span>products</span>
            </div>
            <div>
              <b>{money(stats.avg)}</b>
              <span>avg price</span>
            </div>
            <div>
              <b>
                {money(stats.min)}–{money(stats.max)}
              </b>
              <span>price range</span>
            </div>
          </div>
        )}
      </section>
      <section class="card">
        <h2>Ad pixels</h2>
        {pixels.length ? (
          <ul class="list">
            {pixels.map((p) => (
              <li key={p.name}>
                <span class="nowrap">{p.name}</span>
                <code class="small grow ids">{p.ids.length ? p.ids.join(', ') : 'ID not visible'}</code>
              </li>
            ))}
          </ul>
        ) : (
          <p class="empty">No ad pixels found in the page source.</p>
        )}
      </section>
    </>
  );
}

function Apps({ info }: { info: PageInfo }) {
  const apps = useMemo(() => detectApps(info.html, info.globals), [info]);
  if (!apps.length) return <p class="empty">No known apps detected. Some apps only load on product or cart pages; try one of those.</p>;
  const groups = new Map<string, typeof apps>();
  for (const a of apps) groups.set(a.category, [...(groups.get(a.category) ?? []), a]);
  return (
    <>
      <p class="muted small">{apps.length} apps detected</p>
      {[...groups].map(([cat, list]) => (
        <section class="card" key={cat}>
          <h2>{cat}</h2>
          <ul class="list">
            {list.map((a) => (
              <li key={a.name}>
                <a href={a.url} target="_blank" rel="noreferrer">
                  {a.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Products({ page, plan, products, progress, error }: { page: StorePage; plan: Plan; products: ProductResult | null; progress: string; error: string }) {
  const pro = canUsePro(plan);
  const [best, setBest] = useState<string[] | null>(null);
  const [bestError, setBestError] = useState(false);
  const money = (c: number) => formatMoney(c, page.info.currency);

  useEffect(() => {
    if (!pro || !products) return;
    cached(`best:${page.domain}`, () => fetchBestsellers(page.origin, page.get)).then(setBest, () => setBestError(true));
  }, [pro, products]);

  if (!products) return <ProductsLoading progress={progress} error={error} />;
  const list = products.products;
  if (!list.length) return <p class="empty">No public products found on this store.</p>;
  const byHandle = new Map(list.map((p) => [p.handle, p]));
  const stats = storeStats(list);
  const file = page.domain.replace(/\W+/g, '-');

  return (
    <>
      <section class="card">
        <h2>Export</h2>
        <div class="row">
          <button class="btn" onClick={() => download(`${file}-products.csv`, toCsv(productRows(list.slice(0, FREE_EXPORT_LIMIT), page.origin)))}>
            CSV: first {Math.min(FREE_EXPORT_LIMIT, list.length)} products
          </button>
          {pro && (
            <button class="btn primary" onClick={() => download(`${file}-variants.csv`, toCsv(variantRows(list, page.origin)))}>
              Full CSV ({list.length} products, all variants)
            </button>
          )}
        </div>
        {!pro && <ProGate plan={plan} message="Export every product and variant with SKUs - unlock Pro">{null}</ProGate>}
      </section>

      <section class="card">
        <h2>Bestsellers</h2>
        <ProGate plan={plan} message="See the top 30 bestsellers in rank order - unlock Pro">
          {bestError ? (
            <p class="error">Could not load the best-selling order for this store.</p>
          ) : !best ? (
            <Spinner text="Loading bestsellers…" />
          ) : !best.length ? (
            <p class="empty">This store hides its best-selling order.</p>
          ) : (
            <ol class="ranked">
              {best.map((h) => {
                const p = byHandle.get(h);
                return (
                  <li key={h}>
                    <a class="grow ellipsis" href={`${page.origin}/products/${h}`} target="_blank" rel="noreferrer">
                      {p?.title ?? h}
                    </a>
                    {p && <span class="muted small nowrap">{money(minPrice(p))}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </ProGate>
      </section>

      <section class="card">
        <h2>Launch timeline</h2>
        <ProGate plan={plan} message="See how fast they launch and test products - unlock Pro">
          <Bars data={launchesPerWeek(list, 12)} label="Products launched per week, last 12 weeks" />
        </ProGate>
      </section>

      <section class="card">
        <h2>Newest products</h2>
        <ul class="list">
          {stats.newest.map((p) => (
            <li key={p.id}>
              <a class="grow ellipsis" href={`${page.origin}/products/${p.handle}`} target="_blank" rel="noreferrer">
                {p.title}
              </a>
              <span class="muted small nowrap">
                {p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : ''} · {money(minPrice(p))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Tracking({ domain, plan, currency }: { domain: string; plan: Plan; currency: string }) {
  const [tracked, setTrackedState] = useState<TrackedStore[] | null>(null);
  const [feed, setFeed] = useState<FeedEntry[] | null>(null);
  const [history, setHistory] = useState<{ title: string; handle: string; prices: number[] }[] | null>(null);
  const [msg, setMsg] = useState('');
  const pro = canUsePro(plan);

  const reload = async () => {
    setTrackedState(await getTracked());
    setFeed(await getFeed(domain));
    const snaps = await getSnapshots(domain);
    const series = new Map<string, { title: string; handle: string; prices: number[] }>();
    for (const s of snaps) {
      for (const [id, p] of Object.entries(s.products)) {
        const e = series.get(id) ?? { title: p.t, handle: p.h, prices: [] };
        e.prices.push(p.p);
        series.set(id, e);
      }
    }
    setHistory([...series.values()].filter((e) => new Set(e.prices).size > 1).slice(0, 25));
  };
  useEffect(() => {
    void reload();
    const onChange = () => void reload();
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, [domain]);

  if (!tracked) return <Spinner text="Loading…" />;
  const isTracked = tracked.some((t) => t.domain === domain);
  const atLimit = !pro && tracked.length >= FREE_TRACK_LIMIT;

  const track = async () => {
    setMsg('');
    // Chrome closes the popup while its prompt shows (first Track only), so the
    // background finishes the job via permissions.onAdded using this marker.
    void chrome.storage.local.set({ pendingTrack: domain });
    // No await before this call: the prompt must come straight from the click.
    // Once all-sites access is granted this resolves at once with no prompt.
    const granted = await chrome.permissions.request({ origins: [ALL_SITES] });
    void chrome.storage.local.remove('pendingTrack');
    if (!granted) return setMsg('Site access is needed to check this store daily.');
    await addTracked(domain);
    setMsg('Tracking. Taking the first snapshot now…');
    void chrome.runtime.sendMessage({ type: 'check', domain }).catch(() => undefined);
  };
  const untrack = async () => {
    await forgetStore(domain);
  };
  const current = tracked.find((t) => t.domain === domain);

  return (
    <>
      <section class="card">
        <h2>This store</h2>
        {isTracked ? (
          <div class="row">
            <span class="grow small">
              {current?.lastCheck ? `Last checked ${new Date(current.lastCheck).toLocaleString()}` : 'First snapshot pending…'}
              {current?.lastError && <span class="error"> · {current.lastError}</span>}
            </span>
            <button class="btn" onClick={() => void untrack()}>
              Stop tracking
            </button>
          </div>
        ) : atLimit ? (
          <ProGate plan={plan} message={`Free plan tracks ${FREE_TRACK_LIMIT} stores. Track unlimited stores - unlock Pro`}>
            {null}
          </ProGate>
        ) : (
          <div class="row">
            <span class="grow small muted">Checks once a day and records every change.</span>
            <button class="btn primary" onClick={() => void track()}>
              Track store
            </button>
          </div>
        )}
        {msg && (
          <p class="small" role="status">
            {msg}
          </p>
        )}
      </section>

      {isTracked && (
        <>
          <section class="card">
            <h2>Change feed</h2>
            <ProGate plan={plan} message="See every price change, launch and sale - unlock Pro">
              {feed ? <Feed feed={feed} domain={domain} currency={currency} /> : <Spinner text="Loading…" />}
            </ProGate>
          </section>
          <section class="card">
            <h2>Price history</h2>
            <ProGate plan={plan} message="Chart price history for every product - unlock Pro">
              {!history ? (
                <Spinner text="Loading…" />
              ) : !history.length ? (
                <p class="empty">No price changes recorded yet.</p>
              ) : (
                <ul class="list">
                  {history.map((h) => (
                    <li key={h.handle}>
                      <a class="grow ellipsis" href={`https://${domain}/products/${h.handle}`} target="_blank" rel="noreferrer">
                        {h.title}
                      </a>
                      <Sparkline values={h.prices} label={`Price history for ${h.title}`} />
                      <span class="small nowrap">{formatMoney(h.prices[h.prices.length - 1], currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </ProGate>
          </section>
        </>
      )}

      <section class="card">
        <h2>
          Tracked stores{' '}
          <span class="muted small">
            {tracked.length}
            {pro ? '' : ` / ${FREE_TRACK_LIMIT}`}
          </span>
        </h2>
        {tracked.length ? (
          <ul class="list">
            {tracked.map((t) => (
              <li key={t.domain}>
                <a class="grow ellipsis" href={`https://${t.domain}`} target="_blank" rel="noreferrer">
                  {t.domain}
                </a>
                <span class="muted small nowrap">{t.productCount != null ? `${t.productCount} products` : 'pending'}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="empty">No stores tracked yet.</p>
        )}
        {!pro && (
          <p class="muted small">
            <Lock /> Daily alerts for new products and price changes are a Pro feature.
          </p>
        )}
      </section>
    </>
  );
}

document.title = APP_NAME;
render(<App />, document.getElementById('app')!);
