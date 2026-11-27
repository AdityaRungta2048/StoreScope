import { Fragment, render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '../style.css';
import { APP_NAME, FREE_TRACK_LIMIT, TRIAL_DAYS } from '../config';
import { download } from '../csv';
import { canUsePro, getPlan, openLogin, openTrial, openUpgrade, refreshPlan, type Plan } from '../pay';
import { clearAll, exportAll, forgetStore, getFeed, getTracked, importAll, type FeedEntry, type TrackedStore } from '../storage';
import { Feed, PlanBadge, ProGate, Spinner } from '../ui';

function Options() {
  const [plan, setPlan] = useState<Plan>('free');
  const [tracked, setTracked] = useState<TrackedStore[] | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedEntry[] | null>(null);
  const [msg, setMsg] = useState('');

  const reload = () => getTracked().then(setTracked);
  useEffect(() => {
    void getPlan().then(setPlan);
    void reload();
    const onChange = () => void reload();
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);
  useEffect(() => {
    setFeed(null);
    if (open) void getFeed(open).then(setFeed);
  }, [open, tracked]);

  const check = async (domain?: string) => {
    setChecking(domain ?? 'all');
    try {
      await chrome.runtime.sendMessage({ type: 'check', domain });
    } finally {
      setChecking(null);
    }
  };
  const remove = async (domain: string) => {
    if (!confirm(`Stop tracking ${domain} and delete its history?`)) return;
    await forgetStore(domain);
    await chrome.permissions.remove({ origins: [`https://${domain}/*`] }).catch(() => false);
  };
  const backup = async () => download(`${APP_NAME.toLowerCase()}-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll()), 'application/json');
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      await importAll(JSON.parse(await file.text()));
      setMsg('Backup restored. Re-allow site access by clicking Track on each store if checks fail.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not read that file.');
    }
  };
  const wipe = async () => {
    if (!confirm('Delete all tracked stores, snapshots and change history? This cannot be undone.')) return;
    await clearAll();
    setMsg('All data cleared.');
  };
  const pro = canUsePro(plan);

  return (
    <div class="options">
      <header class="top">
        <strong>{APP_NAME} settings</strong>
        <span class="grow" />
        <PlanBadge plan={plan} />
      </header>

      <section class="card">
        <h2>Plan</h2>
        <p>
          {plan === 'pro'
            ? 'You are on Pro. Thanks for supporting the extension.'
            : plan === 'trial'
              ? `Your ${TRIAL_DAYS}-day Pro trial is active.`
              : `Free plan: track up to ${FREE_TRACK_LIMIT} stores, export 50 products.`}
        </p>
        <div class="row">
          <button class="btn primary" onClick={() => void openUpgrade()}>
            {plan === 'pro' ? 'Manage subscription' : 'Upgrade to Pro'}
          </button>
          {plan === 'free' && (
            <button class="btn" onClick={() => void openTrial()}>
              Start {TRIAL_DAYS}-day free trial
            </button>
          )}
          {plan !== 'pro' && (
            <button class="btn link" onClick={() => void openLogin()}>
              Already paid? Log in
            </button>
          )}
          <button class="btn link" onClick={() => void refreshPlan().then(setPlan, () => setMsg('Could not reach the payment server.'))}>
            Refresh status
          </button>
        </div>
      </section>

      <section class="card">
        <div class="row">
          <h2 class="grow">
            Tracked stores{' '}
            <span class="muted small">
              {tracked?.length ?? 0}
              {pro ? '' : ` / ${FREE_TRACK_LIMIT}`}
            </span>
          </h2>
          <button class="btn" disabled={!!checking || !tracked?.length} onClick={() => void check()}>
            {checking === 'all' ? 'Checking…' : 'Check all now'}
          </button>
        </div>
        {!tracked ? (
          <Spinner text="Loading…" />
        ) : !tracked.length ? (
          <p class="empty">No stores tracked yet. Open a store, click the toolbar icon, then Tracking → Track store.</p>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Store</th>
                <th scope="col">Products</th>
                <th scope="col">Last check</th>
                <th scope="col">
                  <span class="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tracked.map((t) => (
                <Fragment key={t.domain}>
                  <tr>
                    <td>
                      <button class="btn link" aria-expanded={open === t.domain} onClick={() => setOpen(open === t.domain ? null : t.domain)}>
                        {open === t.domain ? '▾' : '▸'} {t.domain}
                      </button>
                      {t.limited && <span class="tag">limited data</span>}
                      {t.lastError && <div class="error small">{t.lastError}</div>}
                    </td>
                    <td>{t.productCount ?? '—'}</td>
                    <td class="small">{t.lastCheck ? new Date(t.lastCheck).toLocaleString() : 'Pending'}</td>
                    <td class="nowrap">
                      <button class="btn sm" disabled={!!checking} onClick={() => void check(t.domain)}>
                        {checking === t.domain ? 'Checking…' : 'Check now'}
                      </button>{' '}
                      <button class="btn sm" onClick={() => void remove(t.domain)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                  {open === t.domain && (
                    <tr>
                      <td colSpan={4}>
                        <ProGate plan={plan} message="See every price change, launch and sale - unlock Pro">
                          {feed ? <Feed feed={feed} domain={t.domain} /> : <Spinner text="Loading…" />}
                        </ProGate>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section class="card">
        <h2>Your data</h2>
        <p class="muted small">Everything is stored on this device only. Back it up before reinstalling.</p>
        <div class="row">
          <button class="btn" onClick={() => void backup()}>
            Export backup (JSON)
          </button>
          <label class="btn">
            Import backup
            <input type="file" accept="application/json,.json" class="sr-only" onChange={(e) => void restore(e.currentTarget.files?.[0])} />
          </label>
          <button class="btn danger" onClick={() => void wipe()}>
            Clear all data
          </button>
        </div>
        {msg && (
          <p class="small" role="status">
            {msg}
          </p>
        )}
      </section>
      <p class="muted small">{APP_NAME} is not affiliated with Shopify Inc.</p>
    </div>
  );
}

document.title = `${APP_NAME} settings`;
render(<Options />, document.getElementById('app')!);
