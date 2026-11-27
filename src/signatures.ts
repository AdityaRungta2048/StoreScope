export interface AppSignature {
  name: string;
  category: string;
  url: string;
  /** Lower-case substrings matched against the page HTML (script src URLs, inline config). */
  patterns: string[];
  /** window globals the app defines. */
  globals?: string[];
}

export const SIGNATURES: AppSignature[] = [
  // Email & SMS
  { name: 'Klaviyo', category: 'Email & SMS', url: 'https://www.klaviyo.com', patterns: ['static.klaviyo.com', 'klaviyo.com/onsite', 'a.klaviyo.com'], globals: ['klaviyo', '_learnq'] },
  { name: 'Omnisend', category: 'Email & SMS', url: 'https://www.omnisend.com', patterns: ['omnisnippet', 'omnisrc.com', 'omnisend.com'], globals: ['omnisend'] },
  { name: 'Privy', category: 'Email & SMS', url: 'https://www.privy.com', patterns: ['widget.privy.com', 'privy.com/assets'], globals: ['Privy'] },
  { name: 'Postscript', category: 'Email & SMS', url: 'https://www.postscript.io', patterns: ['postscript.io', 'sdk.postscript'], globals: ['postscript'] },
  { name: 'Attentive', category: 'Email & SMS', url: 'https://www.attentive.com', patterns: ['attn.tv', 'attentivemobile.com'], globals: ['__attentive'] },
  { name: 'Recart', category: 'Email & SMS', url: 'https://recart.com', patterns: ['recart.com', 'api.recart'] },
  { name: 'Justuno', category: 'Email & SMS', url: 'https://www.justuno.com', patterns: ['justuno.com'], globals: ['ju_num'] },
  { name: 'Wisepops', category: 'Email & SMS', url: 'https://wisepops.com', patterns: ['wisepops.com', 'wisepops.net'], globals: ['wisepops'] },
  { name: 'PushOwl', category: 'Email & SMS', url: 'https://pushowl.com', patterns: ['pushowl.com'] },

  // Reviews
  { name: 'Judge.me', category: 'Reviews', url: 'https://judge.me', patterns: ['judge.me', 'judgeme'], globals: ['jdgm'] },
  { name: 'Loox', category: 'Reviews', url: 'https://loox.app', patterns: ['loox.io', 'loox.app'] },
  { name: 'Yotpo', category: 'Reviews', url: 'https://www.yotpo.com', patterns: ['staticw2.yotpo.com', 'cdn-widgetsrepository.yotpo.com', 'yotpo.com'], globals: ['yotpo'] },
  { name: 'Okendo', category: 'Reviews', url: 'https://www.okendo.io', patterns: ['okendo.io'], globals: ['okeWidgetApi'] },
  { name: 'Stamped', category: 'Reviews', url: 'https://stamped.io', patterns: ['stamped.io'], globals: ['StampedFn'] },

  // Subscriptions
  { name: 'ReCharge', category: 'Subscriptions', url: 'https://rechargepayments.com', patterns: ['rechargecdn.com', 'rechargeapps.com', 'rechargepayments.com'], globals: ['ReCharge'] },
  { name: 'Seal Subscriptions', category: 'Subscriptions', url: 'https://www.sealsubscriptions.com', patterns: ['sealsubscriptions.com'] },
  { name: 'Appstle Subscriptions', category: 'Subscriptions', url: 'https://appstle.com', patterns: ['appstle'] },

  // Support & chat
  { name: 'Gorgias', category: 'Support & chat', url: 'https://www.gorgias.com', patterns: ['gorgias.chat', 'gorgias.io', 'gorgias.help'], globals: ['GorgiasChat'] },
  { name: 'Tidio', category: 'Support & chat', url: 'https://www.tidio.com', patterns: ['code.tidio.co', 'tidiochat'], globals: ['tidioChatApi'] },
  { name: 'Intercom', category: 'Support & chat', url: 'https://www.intercom.com', patterns: ['widget.intercom.io', 'js.intercomcdn.com'], globals: ['Intercom'] },
  { name: 'Zendesk', category: 'Support & chat', url: 'https://www.zendesk.com', patterns: ['static.zdassets.com'], globals: ['zE'] },

  // Page builders
  { name: 'PageFly', category: 'Page builder', url: 'https://pagefly.io', patterns: ['pagefly'] },
  { name: 'GemPages', category: 'Page builder', url: 'https://gempages.net', patterns: ['gempages'] },
  { name: 'Shogun', category: 'Page builder', url: 'https://getshogun.com', patterns: ['getshogun.com', 'shogun-frontend'] },
  { name: 'Zipify Pages', category: 'Page builder', url: 'https://zipify.com', patterns: ['zipify'] },

  // Upsell & conversion
  { name: 'Bold', category: 'Upsell & conversion', url: 'https://boldcommerce.com', patterns: ['boldapps.net', 'boldcommerce.com'], globals: ['BOLD'] },
  { name: 'Vitals', category: 'Upsell & conversion', url: 'https://vitals.app', patterns: ['vitals.co/', 'vitals.app'], globals: ['VITALS'] },
  { name: 'Hextom', category: 'Upsell & conversion', url: 'https://hextom.com', patterns: ['hextom.com'] },
  { name: 'Rebuy', category: 'Upsell & conversion', url: 'https://www.rebuyengine.com', patterns: ['rebuyengine.com'], globals: ['Rebuy'] },
  { name: 'ReConvert', category: 'Upsell & conversion', url: 'https://www.reconvert.io', patterns: ['reconvert', 'stilyoapps.com'] },
  { name: 'Frequently Bought Together', category: 'Upsell & conversion', url: 'https://www.codeblackbelt.com', patterns: ['codeblackbelt'] },
  { name: 'Infinite Options', category: 'Upsell & conversion', url: 'https://apps.shopify.com/custom-options', patterns: ['shoppad.com', 'shoppad'] },

  // Loyalty & referrals
  { name: 'Smile.io', category: 'Loyalty & referrals', url: 'https://smile.io', patterns: ['smile.io', 'smile-ui'], globals: ['SmileUI'] },
  { name: 'LoyaltyLion', category: 'Loyalty & referrals', url: 'https://loyaltylion.com', patterns: ['loyaltylion'], globals: ['loyaltylion'] },
  { name: 'Growave', category: 'Loyalty & referrals', url: 'https://www.growave.io', patterns: ['growave'] },
  { name: 'UpPromote', category: 'Loyalty & referrals', url: 'https://uppromote.com', patterns: ['uppromote'] },
  { name: 'Refersion', category: 'Loyalty & referrals', url: 'https://www.refersion.com', patterns: ['refersion.com'] },
  { name: 'Wishlist Plus (Swym)', category: 'Loyalty & referrals', url: 'https://swym.it', patterns: ['swymrelay', 'swym.it', 'swymcdn'], globals: ['_swat'] },

  // Payments / BNPL
  { name: 'Afterpay', category: 'Buy now, pay later', url: 'https://www.afterpay.com', patterns: ['afterpay.com', 'static.afterpay'], globals: ['afterpay'] },
  { name: 'Klarna', category: 'Buy now, pay later', url: 'https://www.klarna.com', patterns: ['klarna.com', 'klarnaservices.com', 'klarnacdn.net'], globals: ['Klarna'] },
  { name: 'Sezzle', category: 'Buy now, pay later', url: 'https://sezzle.com', patterns: ['sezzle.com', 'sezzle-shopify'], globals: ['Sezzle'] },
  { name: 'Shop Pay Installments', category: 'Buy now, pay later', url: 'https://shop.app', patterns: ['shopify-payment-terms', 'shop-pay-installments', 'shop_pay_installments'] },

  // Analytics & attribution
  { name: 'Triple Whale', category: 'Analytics', url: 'https://www.triplewhale.com', patterns: ['triplewhale', 'triplepixel'], globals: ['TriplePixel'] },
  { name: 'Elevar', category: 'Analytics', url: 'https://www.getelevar.com', patterns: ['getelevar.com', 'elevar-gtm'] },
  { name: 'Lucky Orange', category: 'Analytics', url: 'https://www.luckyorange.com', patterns: ['luckyorange.com', 'luckyorange.net'] },
  { name: 'Hotjar', category: 'Analytics', url: 'https://www.hotjar.com', patterns: ['static.hotjar.com', 'hotjar.com'], globals: ['hj'] },
  { name: 'Microsoft Clarity', category: 'Analytics', url: 'https://clarity.microsoft.com', patterns: ['clarity.ms'], globals: ['clarity'] },

  // Translation
  { name: 'Weglot', category: 'Translation', url: 'https://www.weglot.com', patterns: ['weglot.com'], globals: ['Weglot'] },
  { name: 'Langify', category: 'Translation', url: 'https://langify-app.com', patterns: ['langify'], globals: ['langify'] },

  // Search & filters
  { name: 'Searchanise', category: 'Search & filters', url: 'https://searchanise.io', patterns: ['searchanise'], globals: ['Searchanise'] },
  { name: 'Boost Commerce', category: 'Search & filters', url: 'https://boostcommerce.net', patterns: ['boostcommerce.net', 'bc-sf-filter', 'boost-pfs', 'boost-sd'] },
  { name: 'Algolia', category: 'Search & filters', url: 'https://www.algolia.com', patterns: ['algolia.net', 'algolianet.com', 'algoliasearch'], globals: ['algoliasearch'] },

  // Shipping & post-purchase
  { name: 'AfterShip', category: 'Shipping', url: 'https://www.aftership.com', patterns: ['aftership.com', 'aftership'] },
  { name: 'Route', category: 'Shipping', url: 'https://route.com', patterns: ['routeapp.io', 'route-widget'] },
];

/** Every global name any signature or pixel checks, for the in-page probe. */
export const ALL_GLOBALS = [
  ...new Set([...SIGNATURES.flatMap((s) => s.globals ?? []), 'fbq', 'ttq', 'gtag', 'dataLayer', 'pintrk', 'snaptr', 'rdt']),
];

/** Installed apps, given the page HTML and the globals present on window. */
export function detectApps(html: string, globals: string[] = [], signatures = SIGNATURES): AppSignature[] {
  const lower = html.toLowerCase();
  const present = new Set(globals);
  return signatures.filter(
    (s) => s.patterns.some((p) => lower.includes(p.toLowerCase())) || (s.globals ?? []).some((g) => present.has(g)),
  );
}

export interface Pixel {
  name: string;
  ids: string[];
}

const uniq = (xs: string[]) => [...new Set(xs)];
const all = (html: string, re: RegExp) => uniq([...html.matchAll(re)].map((m) => m[1]));

/** Ad and analytics pixels with IDs where visible in the HTML. */
export function detectPixels(html: string, globals: string[] = []): Pixel[] {
  const g = new Set(globals);
  const out: Pixel[] = [];
  const add = (name: string, found: boolean, ids: string[]) => {
    if (found || ids.length) out.push({ name, ids });
  };
  add(
    'Meta (Facebook)',
    g.has('fbq') || /connect\.facebook\.net/.test(html),
    all(html, /fbq\(\s*\\?['"]init\\?['"]\s*,\s*\\?['"](\d{6,20})/g),
  );
  add('TikTok', g.has('ttq') || /analytics\.tiktok\.com/.test(html), all(html, /ttq\.load\(\s*\\?['"]([A-Z0-9]{10,30})/g));
  add(
    'Google Ads / GA4',
    g.has('gtag') || /googletagmanager\.com|google-analytics\.com/.test(html),
    uniq([
      ...all(html, /["'=/,\s(](AW-\d{6,12})\b/g),
      ...all(html, /["'=/,\s(](G-[A-Z0-9]{6,12})\b/g),
      ...all(html, /["'=/,\s(](GTM-[A-Z0-9]{4,10})\b/g),
    ]),
  );
  add('Pinterest', g.has('pintrk') || /s\.pinimg\.com\/ct/.test(html), all(html, /pintrk\(\s*\\?['"]load\\?['"]\s*,\s*\\?['"](\d{6,20})/g));
  add('Snapchat', g.has('snaptr') || /sc-static\.net/.test(html), all(html, /snaptr\(\s*\\?['"]init\\?['"]\s*,\s*\\?['"]([a-f0-9-]{20,40})/g));
  add('Reddit', g.has('rdt') || /redditstatic\.com/.test(html), all(html, /rdt\(\s*\\?['"]init\\?['"]\s*,\s*\\?['"]([a-z0-9_-]{6,30})/gi));
  return out;
}
