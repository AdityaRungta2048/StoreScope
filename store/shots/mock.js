// Fake chrome.* APIs and a made-up store ("Fernhill Goods") so the real popup
// can be rendered for Web Store screenshots. Loaded before popup.js by render.ps1.
// The view to open comes from ?view=overview|apps|products|tracking.
(() => {
  const DAY = 86_400_000;
  const now = Date.now();
  const iso = (t) => new Date(t).toISOString();
  const ymd = (t) => iso(t).slice(0, 10);
  const DOMAIN = 'www.fernhill-goods.com';
  const ORIGIN = `https://${DOMAIN}`;

  // ---------- products ----------
  const names = [
    ['Merino Trail Socks', 24], ['Waxed Canvas Tote', 68], ['Ridgeline Rain Shell', 189], ['Camp Enamel Mug', 22],
    ['Alpine Fleece Pullover', 118], ['Wool Beanie', 34], ['Trail Runner 2', 145], ['Insulated Bottle 750ml', 38],
    ['Packable Down Vest', 159], ['Everyday Chino', 88], ['Linen Camp Shirt', 74], ['Leather Card Wallet', 45],
    ['Cedar Candle', 32], ['Stoneware Bowl Set', 56], ['Cotton Throw Blanket', 98], ['Canvas Daypack 22L', 112],
    ['Organic Tee', 29], ['Heavyweight Hoodie', 84], ['Quilted Overshirt', 128], ['Hiking Short', 58],
    ['Sun Hat', 42], ['Thermal Base Layer', 64], ['Rolltop Dry Bag', 36], ['Field Notebook 3-Pack', 18],
    ['Titanium Spork', 14], ['Hammock Lite', 79], ['Trekking Poles', 99], ['Merino Neck Gaiter', 28],
    ['Ceramic Pour-Over', 46], ['Wool Blend Scarf', 52], ['Utility Belt', 39], ['Down Booties', 69],
    ['Camp Chair', 129], ['Headlamp 400', 49], ['Travel Pillow', 34], ['Ripstop Anorak', 139],
    ['Corduroy Cap', 32], ['Fleece Gloves', 26], ['Weekend Duffel', 148], ['Ultralight Tarp', 119],
  ];
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Newest first; launches spread over the last ~14 weeks, busier recently.
  const ageDays = [1, 2, 4, 5, 7, 9, 10, 12, 14, 15, 17, 20, 22, 24, 27, 29, 31, 34, 37, 41, 44, 48, 52, 55, 59, 63, 66, 70, 74, 79, 83, 88, 92, 120, 150, 180, 220, 260, 300, 360];
  const products = names.map(([title, dollars], i) => {
    const onSale = i % 5 === 1;
    return {
      id: 8100000 + i,
      title,
      handle: slug(title),
      vendor: 'Fernhill Goods',
      product_type: 'Outdoor',
      published_at: iso(now - ageDays[i] * DAY),
      images: [],
      variants: ['S', 'M', 'L'].map((size, v) => ({
        id: 9100000 + i * 10 + v,
        title: size,
        sku: `FH-${1000 + i}-${size}`,
        option1: size,
        price: dollars.toFixed(2),
        compare_at_price: onSale ? (dollars * 1.25).toFixed(2) : null,
        available: !(i % 7 === 3 && v === 2),
      })),
    };
  });
  const bestOrder = [6, 2, 4, 0, 15, 8, 17, 1, 9, 18, 3, 7, 26, 35, 38, 10, 5, 21, 11, 13, 32, 24, 19, 14, 30, 27, 12, 29, 22, 33];
  const bestHtml = bestOrder.map((i) => `<a href="/products/${products[i].handle}">${products[i].title}</a>`).join('\n');

  // ---------- page HTML with app and pixel signatures ----------
  const html = `<html><head>
<script src="https://cdn.shopify.com/s/files/1/0001/theme.js"></script>
<script src="https://static.klaviyo.com/onsite/js/klaviyo.js"></script>
<script src="https://cdn.judge.me/widget_preloader.js"></script>
<script src="https://static.rechargecdn.com/assets/js/widget.min.js"></script>
<script src="https://config.gorgias.chat/bundle-loader/abc"></script>
<script src="https://cdn.rebuyengine.com/onsite/js/rebuy.js"></script>
<script src="https://js.afterpay.com/afterpay-1.x.js"></script>
<script src="https://api.config-security.com/triplewhale.js"></script>
<script src="https://cdn.weglot.com/weglot.min.js"></script>
<script src="https://static.hotjar.com/c/hotjar-1.js"></script>
<script>fbq('init', '418203957716342');</script>
<script src="https://connect.facebook.net/en_US/fbevents.js"></script>
<script>ttq.load('CN4T8QJC77U1A9KD0B5G');</script>
<script src="https://www.googletagmanager.com/gtag/js?id=G-7QK2M9XT4B"></script>
<script>gtag('config', 'AW-604281937');</script>
<script>pintrk('load', '2614823650917');</script>
</head><body></body></html>`;

  const pageInfo = {
    url: `${ORIGIN}/`,
    hasShopifyGlobal: true,
    hasShopifyCdn: true,
    shop: 'fernhill-goods.myshopify.com',
    currency: 'USD',
    theme: { name: 'Fernhill 2026', id: 144001, themeStoreId: 887, schemaName: 'Dawn', schemaVersion: '15.2.0', role: 'main' },
    html,
    globals: ['klaviyo', 'jdgm', 'fbq', 'ttq', 'gtag', 'dataLayer', 'pintrk'],
  };

  const ok = (text, contentType = 'application/json') => ({ ok: true, status: 200, contentType, text });
  function route(url) {
    const u = new URL(url);
    const page = Number(u.searchParams.get('page') || 1);
    if (u.pathname === '/products.json') return ok(JSON.stringify({ products: page === 1 ? products : [] }));
    if (u.pathname === '/collections/all' && u.searchParams.get('sort_by') === 'best-selling') return ok(page === 1 ? bestHtml : '', 'text/html');
    return { ok: false, status: 404, contentType: '', text: '' };
  }

  // ---------- tracking data ----------
  const cents = (p) => Math.round(parseFloat(p.variants[0].price) * 100);
  const snapDays = 14;
  // Products whose price moves over the snapshot window: index -> price per day (cents).
  const moves = {
    2: (d) => (d < 6 ? 18900 : d < 10 ? 16900 : 15900),
    4: (d) => (d < 9 ? 11800 : 9900),
    15: (d) => (d < 4 ? 11200 : d < 11 ? 12400 : 11900),
    9: (d) => (d < 7 ? 8800 : 7900),
    18: (d) => (d < 12 ? 12800 : 13800),
  };
  const local = {};
  const dates = [];
  for (let d = 0; d < snapDays; d++) {
    const t = now - (snapDays - 1 - d) * DAY;
    const date = ymd(t);
    dates.push(date);
    const snapProducts = {};
    products.forEach((p, i) => {
      if (ageDays[i] >= snapDays - 1 - d) {
        snapProducts[String(p.id)] = { h: p.handle, t: p.title, p: moves[i] ? moves[i](d) : cents(p), c: 0, a: true, d: p.published_at };
      }
    });
    local[`snap:${DOMAIN}:${date}`] = { date, limited: false, products: snapProducts };
  }
  local[`snaps:${DOMAIN}`] = dates;
  const ch = (type, i, from, to) => ({ type, id: String(products[i].id), handle: products[i].handle, title: products[i].title, from, to });
  local[`feed:${DOMAIN}`] = [
    { date: iso(now - 0.2 * DAY), changes: [ch('new', 0), ch('price_down', 2, 16900, 15900), ch('sale_start', 1, 8500, 6800)] },
    { date: iso(now - 1.2 * DAY), changes: [ch('new', 1), ch('price_up', 18, 12800, 13800), ch('sellout', 3)] },
    { date: iso(now - 3.2 * DAY), changes: [ch('price_down', 15, 12400, 11900), ch('new', 2)] },
    { date: iso(now - 4.2 * DAY), changes: [ch('price_down', 4, 11800, 9900), ch('restock', 10)] },
  ];
  local.tracked = [
    { domain: DOMAIN, addedAt: now - 20 * DAY, lastCheck: now - 2 * 3_600_000, productCount: products.length },
    { domain: 'www.saltmarsh-supply.com', addedAt: now - 15 * DAY, lastCheck: now - 2 * 3_600_000, productCount: 212 },
    { domain: 'www.northpeak-outfitters.com', addedAt: now - 9 * DAY, lastCheck: now - 2 * 3_600_000, productCount: 1348 },
    { domain: 'www.loomwell-home.com', addedAt: now - 3 * DAY, lastCheck: now - 2 * 3_600_000, productCount: 96 },
  ];

  // ---------- chrome.* shim ----------
  const listeners = new Set();
  const area = (data) => ({
    async get(keys) {
      if (keys == null) return { ...data };
      if (typeof keys === 'string') keys = [keys];
      if (Array.isArray(keys)) return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]]));
      return Object.fromEntries(Object.entries(keys).map(([k, d]) => [k, k in data ? data[k] : d]));
    },
    async set(items) {
      Object.assign(data, items);
      listeners.forEach((l) => l({}, 'local'));
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k];
    },
    async clear() {
      for (const k of Object.keys(data)) delete data[k];
    },
  });
  const noopEvent = { addListener() {}, removeListener() {}, hasListener: () => false };
  const chromeShim = {
    runtime: {
      id: 'storescope-screenshots',
      getURL: (p) => `/${p.replace(/^\//, '')}`,
      getManifest: () => ({ name: 'StoreScope', version: '1.0.0' }),
      openOptionsPage: async () => {},
      sendMessage: async () => ({ ok: true }),
      onMessage: noopEvent,
      lastError: undefined,
    },
    storage: {
      local: area(local),
      session: area({ plan: { plan: 'pro', at: now } }),
      sync: area({}),
      onChanged: { addListener: (l) => listeners.add(l), removeListener: (l) => listeners.delete(l) },
    },
    tabs: { query: async () => [{ id: 1, url: `${ORIGIN}/`, active: true }], create: async () => ({}) },
    scripting: {
      executeScript: async ({ world, args }) => [{ result: world === 'MAIN' ? pageInfo : route(args[0]) }],
    },
    permissions: { request: async () => true, contains: async () => true, remove: async () => true },
    management: { getSelf: async () => ({ installType: 'normal' }) },
    windows: { getCurrent: async () => ({ id: 1 }), create: async () => ({}) },
    action: { openPopup: async () => {} },
  };
  window.chrome = chromeShim;
  window.browser = chromeShim;

  // Open the requested tab once the popup has rendered.
  const view = new URLSearchParams(location.search).get('view') || 'overview';
  if (view !== 'overview') {
    const timer = setInterval(() => {
      const tab = document.getElementById(`tab-${view}`);
      if (tab) {
        clearInterval(timer);
        tab.click();
      }
    }, 20);
  }
})();
