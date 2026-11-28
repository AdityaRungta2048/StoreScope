# Chrome Web Store listing

## Name

StoreScope

## Summary (132 characters max)

See any store's theme, apps, ad pixels, bestsellers and price changes. Track competitors daily. For Shopify stores.

## Category

Productivity (alternative: Tools)

## Language

English

## Full description

Open any Shopify store and see its theme, apps, ad pixels, bestsellers and every price change. Track competitors automatically.

Built for dropshippers, DTC brand owners and e-commerce agencies who do competitor research every day.

FREE
• Store check: instantly see if the current site runs on Shopify
• Theme: name, theme store ID and schema version
• Apps: detects 50+ popular apps (reviews, email & SMS, upsells, subscriptions, page builders, search, analytics, BNPL and more)
• Ad pixels: Meta, TikTok, Google Ads / GA4, Pinterest, Snapchat and Reddit, with pixel IDs where visible
• Store stats: product count, price range, average price, newest products
• CSV export of the first 50 products
• Track up to 5 stores with daily snapshots

PRO ($7/month with a 7-day free trial, or $49/year)
• Unlimited tracked stores
• Bestsellers: the store's top 30 products in best-selling order
• Change feed: new products, removed products, price increases and drops, sales started and ended, restocks and sell-outs
• Price history chart for every product
• Launch timeline: products launched per week, so you see how fast a competitor tests products
• Desktop notifications when a tracked store adds products or changes prices
• Full CSV export: every product and every variant with SKU, options, price, compare-at price, stock and image URL

PRIVATE BY DESIGN
• No account needed for the free plan
• All data stays on your device. No servers, no tracking, no analytics
• Reads only public data any visitor's browser can see, at most one request per second per store

Not affiliated with Shopify Inc. Shopify is a trademark of Shopify Inc.

## Single purpose statement

StoreScope helps users research online stores built on Shopify by showing public information about the store in the current tab (theme, apps, ad pixels, products, prices) and by tracking changes to stores the user chooses to follow.

## Permission justifications

**activeTab** – When the user clicks the toolbar icon, StoreScope reads the current tab to detect whether it is a Shopify store and which theme, apps and ad pixels it uses. Access ends when the tab changes, and no site access is requested at install.

**scripting** – Used with activeTab to run the detection function in the current tab (to read `window.Shopify` and the page source) and to request the store's public product data from the page.

**storage** – Saves the list of tracked stores, settings and the cached plan status. Also required by the ExtensionPay payment library.

**unlimitedStorage** – Each tracked store keeps up to 90 daily product snapshots for change history and price charts. Large stores can exceed the default 10 MB local storage quota.

**alarms** – Runs one check per day that refreshes tracked stores and detects changes.

**notifications** – Shows a desktop notification when a tracked store adds products or changes prices (Pro feature, user-chosen stores only).

**Host permission https://extensionpay.com/\*** – Required by ExtensionPay, the payment provider, to confirm a purchase or trial and unlock Pro features.

**Optional host permission https://\*/\*** – Never requested at install. The first time the user clicks "Track store", StoreScope asks once for this access so the daily background check can read the public product data (`/products.json`, collection and product pages) of the stores the user chose to track. Asking once instead of per store keeps the popup open on later Track clicks, because Chrome closes the popup while a permission prompt is shown. It is used only for tracked stores, never to read pages the user browses, and users can remove it at any time in Chrome's extension settings.

## Remote code

No. All code is bundled in the package. The extension only fetches data (JSON and HTML), never code.

## Data usage disclosures

- Checked: **Personally identifiable information** (ExtensionPay stores the buyer's email when they upgrade or start a trial), **Financial and payment information** (ExtensionPay/Stripe process the payment and the extension reads paid/trial status; card details never reach StoreScope), **Website content** (reads the current store's page HTML and saves tracked stores' product titles and prices on the device).
- Not checked: health, authentication, personal communications, location, web history, user activity.
- Data is not sold or transferred to third parties, not used for unrelated purposes and not used for creditworthiness.

## Screenshots to capture (1280×800 or 640×400)

1. Overview tab on a well-known store (theme, stats, pixels)
2. Apps tab with several detected apps
3. Products tab with bestsellers and launch timeline (Pro)
4. Tracking tab with change feed and price history (Pro)
5. Options page with several tracked stores

## Privacy policy URL

https://adityarungta2048.github.io/StoreScope/privacy.html (source: `docs/privacy.md`, served by GitHub Pages from `/docs`). Homepage: https://adityarungta2048.github.io/StoreScope/
