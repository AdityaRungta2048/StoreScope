import { SNAPSHOT_KEEP } from './config';
import type { Change, Snapshot } from './diff';

export interface TrackedStore {
  domain: string;
  addedAt: number;
  lastCheck?: number;
  lastError?: string;
  limited?: boolean;
  productCount?: number;
}

export interface FeedEntry {
  date: string;
  changes: Change[];
}

const local = chrome.storage.local;
const FEED_KEEP = 200;

export const today = (d = new Date()) => d.toISOString().slice(0, 10);

export async function getTracked(): Promise<TrackedStore[]> {
  return ((await local.get('tracked')).tracked as TrackedStore[] | undefined) ?? [];
}

export const setTracked = (tracked: TrackedStore[]) => local.set({ tracked });

/** Adds a store to the tracked list if it is not there yet. */
export async function addTracked(domain: string) {
  const list = await getTracked();
  if (!list.some((t) => t.domain === domain)) await setTracked([...list, { domain, addedAt: Date.now() }]);
}

export async function updateTracked(domain: string, patch: Partial<TrackedStore>) {
  const list = await getTracked();
  await setTracked(list.map((t) => (t.domain === domain ? { ...t, ...patch } : t)));
}

const indexKey = (domain: string) => `snaps:${domain}`;
const snapKey = (domain: string, date: string) => `snap:${domain}:${date}`;
const feedKey = (domain: string) => `feed:${domain}`;

/** Snapshot dates for a store, oldest first. */
export async function snapshotDates(domain: string): Promise<string[]> {
  return ((await local.get(indexKey(domain)))[indexKey(domain)] as string[] | undefined) ?? [];
}

export async function getSnapshot(domain: string, date: string): Promise<Snapshot | undefined> {
  return (await local.get(snapKey(domain, date)))[snapKey(domain, date)] as Snapshot | undefined;
}

export async function latestSnapshot(domain: string): Promise<Snapshot | undefined> {
  const dates = await snapshotDates(domain);
  return dates.length ? getSnapshot(domain, dates[dates.length - 1]) : undefined;
}

export async function getSnapshots(domain: string): Promise<Snapshot[]> {
  const dates = await snapshotDates(domain);
  if (!dates.length) return [];
  const data = await local.get(dates.map((d) => snapKey(domain, d)));
  return dates.map((d) => data[snapKey(domain, d)] as Snapshot).filter(Boolean);
}

/** Saves (or replaces) the snapshot for its date and prunes to the newest SNAPSHOT_KEEP. */
export async function saveSnapshot(domain: string, snap: Snapshot) {
  const dates = [...new Set([...(await snapshotDates(domain)), snap.date])].sort();
  const drop = dates.splice(0, Math.max(0, dates.length - SNAPSHOT_KEEP));
  await local.set({ [snapKey(domain, snap.date)]: snap, [indexKey(domain)]: dates });
  if (drop.length) await local.remove(drop.map((d) => snapKey(domain, d)));
}

export async function getFeed(domain: string): Promise<FeedEntry[]> {
  return ((await local.get(feedKey(domain)))[feedKey(domain)] as FeedEntry[] | undefined) ?? [];
}

export async function addFeed(domain: string, entry: FeedEntry) {
  const feed = [entry, ...(await getFeed(domain))].slice(0, FEED_KEEP);
  await local.set({ [feedKey(domain)]: feed });
}

/** Removes a store and all its data. */
export async function forgetStore(domain: string) {
  const dates = await snapshotDates(domain);
  await setTracked((await getTracked()).filter((t) => t.domain !== domain));
  await local.remove([indexKey(domain), feedKey(domain), ...dates.map((d) => snapKey(domain, d))]);
}

export const exportAll = () => local.get(null);

export async function importAll(data: unknown) {
  if (!data || typeof data !== 'object' || !Array.isArray((data as Record<string, unknown>).tracked)) {
    throw new Error('Not a valid backup file.');
  }
  await local.clear();
  await local.set(data as Record<string, unknown>);
}

export const clearAll = () => local.clear();
