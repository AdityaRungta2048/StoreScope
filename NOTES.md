# Build notes

Decisions made during the build, so the owner knows what was chosen and why.

- **Plain multi-entry Vite config** instead of `@crxjs/vite-plugin`. A 20-line plugin in `vite.config.ts` emits `manifest.json` (from `manifest.config.ts`) and copies ExtensionPay's prebuilt `dist/ExtPay.js` as the content script. Content scripts can't be ES modules, so reusing the library's own IIFE build avoids a second build step.
- **`vite.config.ts` is not type-checked by `tsc`**: it is Node build tooling and would need `@types/node`, which is not on the allowed dependency list. All extension code, tests and the manifest are checked in strict mode.
- **Popup requests go through the page.** On-demand analysis uses `activeTab` and runs `fetch` inside the tab via `chrome.scripting.executeScript`. Requests are then same-origin, so they work even when the store redirects between domains, and no host permission is needed.
- **Tracking uses the background `fetch`** with optional all-sites access (`https://*/*`), asked for on the first Track click. Chrome closes the popup while its permission prompt shows, so asking once means later Tracks start instantly with the popup open. For that first prompt, a `pendingTrack` marker plus `chrome.permissions.onAdded` in the service worker finishes adding the store. Stop tracking keeps the access, since other tracked stores need it.
- **Rate limit:** every request goes through `politeFetcher`, which keeps at least 1 s between requests. Popup results (products, bestsellers) are cached in `chrome.storage.session` for 10 minutes so reopening the popup doesn't refetch.
- **Limited mode** (when `/products.json` is blocked) reads at most 50 products (`FALLBACK_PRODUCT_CAP`), as fetching one product per second for thousands of products would be too slow. Diffs skip "new" when the previous snapshot was limited and "removed" when the new one is, to avoid false alarms.
- **Snapshots** store per product: handle, title, lowest variant price, highest compare-at price, any-variant-available and published date. A per-store index key (`snaps:<domain>`) lists snapshot dates so pruning to 90 doesn't need to scan all storage. Snapshot keys follow `snap:<domain>:<YYYY-MM-DD>`.
- **"On sale"** means compare-at price > current price. A price drop that also starts a sale reports both changes.
- **Free users are still snapshotted daily** (tracking is free for 5 stores); the change feed, price history and notifications are Pro. Upgrading shows history that is already there.
- **Notifications** skip restock/sell-out-only runs to stay quiet; those changes still appear in the feed.
- **Manual check** of a store is skipped if it was checked in the last 60 seconds (prevents duplicate first checks from popup and permission listener).
- **Theme Store ID** links to a theme search, since the theme store has no stable ID URL.
- **CSV** cells that start with `=`, `+`, `-` or `@` (non-numeric) get a leading `'` so competitor data can't inject spreadsheet formulas. Files start with a UTF-8 BOM so Excel shows unicode correctly.
- **Shared UI** lives in `src/ui.tsx` and `src/style.css` (one file each), used by popup and options.
- **`npm run zip`** uses a small dependency-free Node script (`scripts/zip.mjs`) so it works on every OS without a `zip` binary.
- **Signatures** are substring matches on the page HTML plus `window` globals. Some apps load only on product or cart pages; the empty state says so.
- **Git identity:** commits use the repository owner's identity, set in the local git config.
