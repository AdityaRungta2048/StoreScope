import { ALL_SITES, APP_NAME } from './config';
import { CHANGE_LABELS, diffSnapshots, toSnapshot, type Change } from './diff';
import { canUsePro, extpay, getPlan, refreshPlan } from './pay';
import { fetchProducts, nativeFetchText, politeFetcher } from './shopify';
import { addFeed, addTracked, getTracked, latestSnapshot, saveSnapshot, today, updateTracked } from './storage';

extpay.startBackground();
extpay.onPaid.addListener(() => void refreshPlan().catch(() => undefined));
extpay.onTrialStarted.addListener(() => void refreshPlan().catch(() => undefined));

const ALARM = 'daily-check';

async function ensureAlarm() {
  if (!(await chrome.alarms.get(ALARM))) {
    await chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: 1440 });
  }
}
chrome.runtime.onInstalled.addListener(() => void ensureAlarm());
chrome.runtime.onStartup.addListener(() => void ensureAlarm());

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) void checkAll();
});

let running: Promise<void> | null = null;

/** Checks every tracked store (or one), one after another. One failing store never stops the rest. */
function checkAll(only?: string): Promise<void> {
  if (running) return running.then(() => (only ? checkAll(only) : undefined));
  running = (async () => {
    const get = politeFetcher(nativeFetchText);
    const plan = await getPlan();
    for (const store of await getTracked()) {
      if (only && store.domain !== only) continue;
      // Popup and permission listener can both ask for the first check.
      if (only && store.lastCheck && Date.now() - store.lastCheck < 60_000) continue;
      try {
        const changes = await checkStore(store.domain, get);
        if (changes.length && canUsePro(plan)) notify(store.domain, changes);
      } catch (e) {
        await updateTracked(store.domain, { lastCheck: Date.now(), lastError: e instanceof Error ? e.message : String(e) });
      }
    }
  })().finally(() => (running = null));
  return running;
}

async function checkStore(domain: string, get: ReturnType<typeof politeFetcher>): Promise<Change[]> {
  const origin = `https://${domain}`;
  if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) {
    throw new Error('Site access was removed. Click Track again to allow it.');
  }
  const { products, limited } = await fetchProducts(origin, get);
  if (!products.length) throw new Error('No products could be read from this store.');
  const snap = toSnapshot(products, today(), limited);
  const prev = await latestSnapshot(domain);
  const changes = prev ? diffSnapshots(prev, snap) : [];
  await saveSnapshot(domain, snap);
  if (changes.length) await addFeed(domain, { date: new Date().toISOString(), changes });
  await updateTracked(domain, { lastCheck: Date.now(), lastError: undefined, limited, productCount: products.length });
  return changes;
}

function notify(domain: string, changes: Change[]) {
  const interesting = changes.filter((c) => c.type !== 'restock' && c.type !== 'sellout');
  if (!interesting.length) return;
  const counts = new Map<string, number>();
  for (const c of interesting) counts.set(CHANGE_LABELS[c.type], (counts.get(CHANGE_LABELS[c.type]) ?? 0) + 1);
  chrome.notifications.create(`changes:${domain}:${Date.now()}`, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/128.png'),
    title: `${APP_NAME}: ${domain}`,
    message: [...counts].map(([label, n]) => `${n}× ${label}`).join(', '),
  });
}

chrome.permissions.onAdded.addListener(async ({ origins = [] }) => {
  const { pendingTrack } = await chrome.storage.local.get('pendingTrack');
  if (typeof pendingTrack !== 'string' || !origins.some((o) => o === ALL_SITES || o === `https://${pendingTrack}/*`)) return;
  await chrome.storage.local.remove('pendingTrack');
  await addTracked(pendingTrack);
  // Chrome closed the popup for the prompt: reopen it on the Tracking tab.
  // openPopup needs Chrome 127+; older versions just leave it closed.
  await chrome.storage.session.set({ popupTab: 'tracking' });
  try {
    await chrome.action.openPopup();
  } catch {
    await chrome.storage.session.remove('popupTab');
  }
  void checkAll(pendingTrack);
});

chrome.notifications.onClicked.addListener(() => void chrome.runtime.openOptionsPage());

export type BgMessage = { type: 'check'; domain?: string };

chrome.runtime.onMessage.addListener((msg: BgMessage, _sender, respond) => {
  if (msg?.type !== 'check') return;
  checkAll(msg.domain).then(
    () => respond({ ok: true }),
    (e) => respond({ ok: false, error: String(e) }),
  );
  return true;
});
