# StoreScope

Chrome extension for e-commerce competitor research on Shopify stores. Open any store and see its theme, installed apps, ad pixels, bestsellers and price changes, and track competitors automatically.

Not affiliated with Shopify Inc.

Stack: TypeScript, Vite, Preact, Manifest V3. No backend: everything runs in the browser. Payments go through [ExtensionPay](https://extensionpay.com).

## Quick start

```bash
npm install
npm run build
```

Then load it in Chrome:

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `dist/` folder.
4. Open any Shopify store and click the StoreScope toolbar icon.

After code changes, run `npm run build` again and click the reload icon on the extension card.

## Set your ExtensionPay ID

1. Create an account at [extensionpay.com](https://extensionpay.com) and register a new extension.
2. Copy the extension ID it gives you.
3. Put it in `EXTPAY_ID` in `src/config.ts` (the one placeholder left in the code).
4. Connect a Stripe account in the ExtensionPay dashboard.
5. Create the plans in the ExtensionPay dashboard: **$7/month** and **$49/year**. Turn on the free trial there. The code only reads `user.paid` and `user.trialStartedAt` and treats a trial as active for 7 days (`TRIAL_DAYS` in `src/config.ts`).

## Test payments (ExtensionPay test mode)

1. In the ExtensionPay dashboard, keep the extension in **test mode**.
2. Build and load the extension unpacked (see above).
3. Open the popup or the options page and click **Upgrade to Pro**.
4. ExtensionPay asks for your ExtensionPay account password in test mode, then opens Stripe Checkout.
5. Pay with a [Stripe test card](https://docs.stripe.com/testing), e.g. `4242 4242 4242 4242`, any future date, any CVC.
6. The plan badge switches to **Pro** right after payment (`extpay.onPaid` refreshes the cached plan). If it does not, click **Refresh status** on the options page.
7. To test the trial, click **Start 7-day free trial**, enter an email and confirm the link you receive.
8. To reset, delete the test user in the ExtensionPay dashboard and click **Refresh status**.

Switch the extension to live mode in the dashboard before you publish.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the extension into `dist/` |
| `npm run zip` | Builds and packs `dist/` into `dist.zip` for the Chrome Web Store |
| `npm test` | Runs the unit tests (Vitest) |
| `npm run typecheck` | Strict TypeScript check |

## Project layout

```
manifest.config.ts   manifest source (permissions, entry points)
src/config.ts        app name, ExtensionPay ID, limits
src/background.ts    daily alarm, store checks, notifications
src/shopify.ts       fetching, pagination, fallback scraping, stats
src/signatures.ts    app signatures, app and pixel detection
src/diff.ts          snapshot format and diffSnapshots()
src/csv.ts           CSV export
src/pay.ts           plan lookup and the Pro gate
src/storage.ts       chrome.storage helpers
src/ui.tsx           shared components (charts, Pro gate, change feed)
src/popup/           popup UI
src/options/         options page
tests/core.test.ts   unit tests
store/listing.md     Chrome Web Store listing text and permission justifications
```

## How it works

- **Detection** runs in the page's main world through `chrome.scripting.executeScript` using the `activeTab` grant, so no site access is requested at install.
- **Products** come from the public `/products.json` endpoint, 250 per page, until an empty page. If a store blocks it, StoreScope reads `/collections/all` and up to 50 `/products/<handle>.js` files and marks the result as limited data.
- **Tracking** asks for access to one store's origin when you click **Track store**. A daily `chrome.alarms` job fetches each tracked store one after another, never more than one request per second, stores one compact snapshot per day (the newest 90 are kept) and diffs it against the previous one.
- **Rename the product** by changing `APP_NAME` in `src/config.ts`.
