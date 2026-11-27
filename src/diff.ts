import { maxCompareAt, minPrice, type Product } from './shopify';

/** Compact per-product state stored in a daily snapshot. */
export interface SnapProduct {
  /** handle */
  h: string;
  /** title */
  t: string;
  /** lowest variant price, cents */
  p: number;
  /** highest compare-at price, cents (0 = none) */
  c: number;
  /** any variant available */
  a: boolean;
  /** published_at */
  d: string;
}

export interface Snapshot {
  date: string;
  /** true if taken in limited mode (capped subset of products). */
  limited: boolean;
  products: Record<string, SnapProduct>;
}

export type ChangeType = 'new' | 'removed' | 'price_up' | 'price_down' | 'sale_start' | 'sale_end' | 'restock' | 'sellout';

export interface Change {
  type: ChangeType;
  id: string;
  handle: string;
  title: string;
  from?: number;
  to?: number;
}

export function toSnapshot(products: Product[], date: string, limited: boolean): Snapshot {
  const out: Record<string, SnapProduct> = {};
  for (const p of products) {
    out[String(p.id)] = {
      h: p.handle,
      t: p.title,
      p: minPrice(p),
      c: maxCompareAt(p),
      a: p.variants.some((v) => v.available),
      d: p.publishedAt,
    };
  }
  return { date, limited, products: out };
}

const onSale = (s: SnapProduct) => s.c > s.p;

/**
 * Changes between two snapshots of the same store.
 * Limited snapshots hold only a subset, so "new" is skipped when `prev` is
 * limited and "removed" when `next` is limited, to avoid false alarms.
 */
export function diffSnapshots(prev: Snapshot, next: Snapshot): Change[] {
  const changes: Change[] = [];
  const base = (id: string, s: SnapProduct) => ({ id, handle: s.h, title: s.t });

  for (const [id, n] of Object.entries(next.products)) {
    const o = prev.products[id];
    if (!o) {
      if (!prev.limited) changes.push({ type: 'new', ...base(id, n), to: n.p });
      continue;
    }
    if (n.p > o.p) changes.push({ type: 'price_up', ...base(id, n), from: o.p, to: n.p });
    if (n.p < o.p) changes.push({ type: 'price_down', ...base(id, n), from: o.p, to: n.p });
    if (!onSale(o) && onSale(n)) changes.push({ type: 'sale_start', ...base(id, n), from: n.c, to: n.p });
    if (onSale(o) && !onSale(n)) changes.push({ type: 'sale_end', ...base(id, n), from: o.c, to: n.p });
    if (!o.a && n.a) changes.push({ type: 'restock', ...base(id, n) });
    if (o.a && !n.a) changes.push({ type: 'sellout', ...base(id, n) });
  }
  if (!next.limited) {
    for (const [id, o] of Object.entries(prev.products)) {
      if (!next.products[id]) changes.push({ type: 'removed', ...base(id, o), from: o.p });
    }
  }
  return changes;
}

export const CHANGE_LABELS: Record<ChangeType, string> = {
  new: 'New product',
  removed: 'Removed',
  price_up: 'Price up',
  price_down: 'Price drop',
  sale_start: 'Sale started',
  sale_end: 'Sale ended',
  restock: 'Restocked',
  sellout: 'Sold out',
};
