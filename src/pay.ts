import ExtPay from 'extpay';
import { EXTPAY_ID, PLAN_CACHE_MS, TRIAL_DAYS } from './config';

export type Plan = 'free' | 'trial' | 'pro';

export const extpay = ExtPay(EXTPAY_ID);

interface UserLike {
  paid: boolean;
  trialStartedAt: Date | null;
}

export function planFromUser(user: UserLike, now = Date.now()): Plan {
  if (user.paid) return 'pro';
  const started = user.trialStartedAt ? new Date(user.trialStartedAt).getTime() : 0;
  if (started && now - started < TRIAL_DAYS * 86_400_000) return 'trial';
  return 'free';
}

/** The single gate every Pro feature goes through. */
export const canUsePro = (plan: Plan) => plan !== 'free';

const CACHE_KEY = 'plan';

export async function refreshPlan(): Promise<Plan> {
  const plan = planFromUser(await extpay.getUser());
  await chrome.storage.session.set({ [CACHE_KEY]: { plan, at: Date.now() } });
  return plan;
}

/** Current plan, cached in session storage for 10 minutes. Falls back to the last known plan offline. */
export async function getPlan(): Promise<Plan> {
  const cached = (await chrome.storage.session.get(CACHE_KEY))[CACHE_KEY] as { plan: Plan; at: number } | undefined;
  if (cached && Date.now() - cached.at < PLAN_CACHE_MS) return cached.plan;
  try {
    return await refreshPlan();
  } catch {
    return cached?.plan ?? 'free';
  }
}

export const openUpgrade = () => extpay.openPaymentPage();
export const openTrial = () => extpay.openTrialPage(`${TRIAL_DAYS}-day`);
export const openLogin = () => extpay.openLoginPage();
