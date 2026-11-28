/** Product name shown everywhere. Change it here only. */
export const APP_NAME = 'StoreScope';

/** Extension ID from the ExtensionPay dashboard (https://extensionpay.com). */
export const EXTPAY_ID = 'storescope';

/** Stores a free user can track. */
export const FREE_TRACK_LIMIT = 5;
/** Products included in the free CSV export. */
export const FREE_EXPORT_LIMIT = 50;
export const TRIAL_DAYS = 7;
/** Minimum gap between two requests to a store, in ms. */
export const REQUEST_GAP_MS = 1000;
/** Daily snapshots kept per tracked store. */
export const SNAPSHOT_KEEP = 90;
/** Products fetched one by one when /products.json is blocked. */
export const FALLBACK_PRODUCT_CAP = 50;
export const PLAN_CACHE_MS = 10 * 60 * 1000;
/** Host access asked for on the first Track; later Tracks need no prompt, so the popup stays open. */
export const ALL_SITES = 'https://*/*';
