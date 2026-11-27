import type { ComponentChildren } from 'preact';
import { TRIAL_DAYS } from './config';
import { CHANGE_LABELS, type Change } from './diff';
import { canUsePro, openTrial, openUpgrade, type Plan } from './pay';
import { formatMoney } from './shopify';
import type { FeedEntry } from './storage';

export const Lock = () => (
  <svg class="lock" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1Zm2 0h4V5a2 2 0 1 0-4 0v2Z" />
  </svg>
);

/** Shows children on Pro/trial; otherwise a visible locked row with the value message. */
export function ProGate({ plan, message, children }: { plan: Plan; message: string; children: ComponentChildren }) {
  if (canUsePro(plan)) return <>{children}</>;
  return (
    <div class="locked" role="group" aria-label="Pro feature">
      <Lock />
      <span class="grow">{message}</span>
      <button class="btn primary sm" onClick={() => void openUpgrade()}>
        Unlock Pro
      </button>
      <button class="btn link sm" onClick={() => void openTrial()}>
        {TRIAL_DAYS}-day trial
      </button>
    </div>
  );
}

export const PlanBadge = ({ plan }: { plan: Plan }) => (
  <span class={`badge ${plan}`}>{plan === 'pro' ? 'Pro' : plan === 'trial' ? 'Trial' : 'Free'}</span>
);

export function Sparkline({ values, label, width = 90, height = 24 }: { values: number[]; label: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * (width - 4) + 2).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`);
  const last = pts[pts.length - 1].split(',');
  return (
    <svg class="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <title>{label}</title>
      <polyline points={pts.join(' ')} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2" fill="currentColor" />
    </svg>
  );
}

export function Bars({ data, label }: { data: { week: string; count: number }[]; label: string }) {
  const w = 340;
  const h = 90;
  const max = Math.max(1, ...data.map((d) => d.count));
  const bw = w / data.length;
  return (
    <svg class="bars" viewBox={`0 0 ${w} ${h + 16}`} width="100%" role="img" aria-label={label}>
      <title>{label}</title>
      {data.map((d, i) => {
        const bh = (d.count / max) * (h - 12);
        return (
          <g key={d.week}>
            <rect x={i * bw + 2} y={h - bh} width={bw - 4} height={Math.max(bh, d.count ? 1 : 0)} rx="2" class="bar">
              <title>{`Week of ${d.week}: ${d.count} launched`}</title>
            </rect>
            {d.count > 0 && (
              <text x={i * bw + bw / 2} y={h - bh - 3} text-anchor="middle" class="bar-num">
                {d.count}
              </text>
            )}
            {i % 3 === 0 && (
              <text x={i * bw + bw / 2} y={h + 12} text-anchor="middle" class="axis">
                {d.week.slice(5)}
              </text>
            )}
          </g>
        );
      })}
      <line x1="0" x2={w} y1={h} y2={h} class="axis-line" />
    </svg>
  );
}

function changeDetail(c: Change, currency?: string): string {
  const m = (v?: number) => (v == null ? '' : formatMoney(v, currency));
  switch (c.type) {
    case 'price_up':
    case 'price_down':
      return `${m(c.from)} → ${m(c.to)}`;
    case 'sale_start':
      return `${m(c.to)} (was ${m(c.from)})`;
    case 'new':
      return m(c.to);
    default:
      return '';
  }
}

export function Feed({ feed, domain, currency }: { feed: FeedEntry[]; domain: string; currency?: string }) {
  if (!feed.length) return <p class="empty">No changes yet. Changes appear after the next daily check.</p>;
  return (
    <ul class="feed">
      {feed.slice(0, 30).map((e) => (
        <li key={e.date}>
          <div class="muted small">{new Date(e.date).toLocaleString()}</div>
          <ul>
            {e.changes.slice(0, 50).map((c) => (
              <li key={c.type + c.id} class="change">
                <span class={`tag ${c.type}`}>{CHANGE_LABELS[c.type]}</span>
                <a href={`https://${domain}/products/${c.handle}`} target="_blank" rel="noreferrer" class="grow ellipsis">
                  {c.title}
                </a>
                <span class="muted small nowrap">{changeDetail(c, currency)}</span>
              </li>
            ))}
            {e.changes.length > 50 && <li class="muted small">…and {e.changes.length - 50} more</li>}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export const Spinner = ({ text }: { text: string }) => (
  <p class="loading" role="status">
    <span class="spinner" aria-hidden="true" /> {text}
  </p>
);
