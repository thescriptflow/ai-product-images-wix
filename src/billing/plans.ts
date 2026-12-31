/**
 * Monthly Wix plans and billing-cycle math. This file has no imports so it can
 * be tested with plain Node.
 *
 * Refill rule: each billing month the site gets its plan's credits. Unused
 * plan credits do not carry over; the next month resets them to the allowance.
 * Paid plans only, no free plan. Trial grants 5 credits total, not the
 * full monthly allowance. Legacy one-time pack credits never expire.
 */

export const APP_ID = 'daa76557-f2cc-4d12-8993-97f3a766f87a';

export const TRIAL_CREDITS = 5;

export const CREDIT_PLANS = [
  {
    key: 'starter',
    credits: 40,
    name: 'Starter',
    priceLabel: '$4.49/month',
    yearlyLabel: '$45.80/year (15% off)',
    // Existing Dev Center product ID, reused so subscribers keep their plan.
    defaultProductId: '20-credits',
    envNames: ['PLAN_STARTER_PRODUCT_ID', 'PLAN_20_PRODUCT_ID', 'CREDIT_PACK_20_PRODUCT_ID'],
    benefits: ['40 credits/month', 'All AI editing tools', 'Batch product editing', 'Up to 20 AI scenes'],
  },
  {
    key: 'pro',
    credits: 100,
    name: 'Pro',
    priceLabel: '$9.49/month',
    yearlyLabel: '$96.80/year (15% off)',
    defaultProductId: '60-credits',
    envNames: ['PLAN_PRO_PRODUCT_ID', 'PLAN_60_PRODUCT_ID', 'CREDIT_PACK_60_PRODUCT_ID'],
    benefits: ['100 credits/month', 'All AI editing tools', 'Batch product editing', 'Up to 50 AI scenes'],
  },
  {
    key: 'business',
    credits: 240,
    name: 'Business',
    priceLabel: '$19.49/month',
    yearlyLabel: '$198.80/year (15% off)',
    defaultProductId: '150-credits',
    envNames: ['PLAN_BUSINESS_PRODUCT_ID', 'PLAN_150_PRODUCT_ID', 'CREDIT_PACK_150_PRODUCT_ID'],
    benefits: ['240 credits/month', 'All AI editing tools', 'Batch product editing', 'Up to 120 AI scenes'],
  },
] as const;

export type CreditPlan = (typeof CREDIT_PLANS)[number];
export type CreditPlanKey = CreditPlan['key'];
type Env = Record<string, string | undefined>;

export interface CreditPlanOffer {
  key: CreditPlanKey;
  credits: number;
  name: string;
  priceLabel: string;
  yearlyLabel: string;
  benefits: readonly string[];
  productId: string;
}

function cleanProductId(value: string | undefined): string | undefined {
  const id = value?.trim() ?? '';
  if (!id || id.length > 64 || !/^[A-Za-z0-9_-]+$/.test(id)) return undefined;
  return id;
}

/** PLAN_x_PRODUCT_ID, then the older CREDIT_PACK_x_PRODUCT_ID, then the Dev Center id. */
export function productIdForPlan(plan: CreditPlan, env: Env): string {
  for (const name of plan.envNames) {
    const id = cleanProductId(env[name]);
    if (id) return id;
  }
  return plan.defaultProductId;
}

export function planByProductId(productId: string | null | undefined, env: Env): CreditPlan | undefined {
  const id = productId?.trim();
  if (!id) return undefined;
  return CREDIT_PLANS.find((plan) => productIdForPlan(plan, env) === id);
}

export function planOffers(env: Env): CreditPlanOffer[] {
  return CREDIT_PLANS.map((plan) => ({
    key: plan.key,
    credits: plan.credits,
    name: plan.name,
    priceLabel: plan.priceLabel,
    yearlyLabel: plan.yearlyLabel,
    benefits: plan.benefits,
    productId: productIdForPlan(plan, env),
  }));
}

export function upgradeUrl(instanceId: string): string {
  return `https://www.wix.com/apps/upgrade/${APP_ID}?appInstanceId=${encodeURIComponent(instanceId)}`;
}

export function toMillis(value: Date | string | null | undefined): number | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

/** Adds calendar months in UTC. Day 31 becomes the last day of a shorter month. */
export function addMonthsUtc(ms: number, months: number): number {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(
    year,
    month,
    Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  );
}

export interface MonthlyCycle {
  index: number;
  periodStart: number;
  periodEnd: number;
}

/**
 * Wix's Get App Instance gives the purchase time (`timeStamp`) but no cycle end
 * for monthly plans, and no event fires on renewal. Billing months are counted
 * from the purchase time.
 */
export function monthlyCycle(startMs: number, nowMs: number): MonthlyCycle {
  if (nowMs <= startMs) return { index: 0, periodStart: startMs, periodEnd: addMonthsUtc(startMs, 1) };
  const from = new Date(startMs);
  const to = new Date(nowMs);
  let index = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (index < 0) index = 0;
  while (index > 0 && addMonthsUtc(startMs, index) > nowMs) index -= 1;
  while (addMonthsUtc(startMs, index + 1) <= nowMs) index += 1;
  return { index, periodStart: addMonthsUtc(startMs, index), periodEnd: addMonthsUtc(startMs, index + 1) };
}

export interface InstanceBilling {
  packageName?: string | null;
  billingCycle?: string | null;
  timeStamp?: Date | string | null;
  expirationDate?: Date | string | null;
  autoRenewing?: boolean | null;
  invoiceId?: string | null;
  freeTrialInfo?: { status?: string | null; endDate?: Date | string | null } | null;
}

export type SubscriptionState =
  | {
      kind: 'active';
      plan: CreditPlan;
      productId: string;
      cycleKey: string;
      periodStart: string;
      periodEnd: string;
      autoRenewing: boolean | null;
      invoiceId: string | null;
      billingCycle: string;
      trial: boolean;
      credits: number;
    }
  | { kind: 'none' }
  | { kind: 'skip'; reason: string };

const RECURRING = new Set(['MONTHLY', 'YEARLY', 'TWO_YEARS', 'THREE_YEARS', 'FOUR_YEARS', 'FIVE_YEARS']);

/**
 * Turns the app instance billing info into the cycle to grant.
 * - Free instance or no plan: `none` (the credits API ends the plan once its paid month is over).
 * - Monthly or yearly plan: `active`, refilled every calendar month from the purchase time.
 * - Free trial in progress: `active` with TRIAL_CREDITS total, not the full
 *   monthly allowance. One-time purchase: `skip`.
 * - Paid recurring plan with an unknown product id: retained at Business
 *   level so existing subscribers are never locked out.
 */
export function subscriptionState(
  input: { isFree?: boolean | null; billing?: InstanceBilling | null },
  nowMs: number,
  env: Env,
): SubscriptionState {
  const billing = input.billing;
  const productId = billing?.packageName?.trim() ?? '';
  // isFree is ground truth and fail-closed: only an explicit isFree=false
  // (paid plan or trial in progress) grants access. A missing/undefined
  // isFree with a leftover package name must never open the dashboard.
  if (input.isFree !== false || !billing || !productId) return { kind: 'none' };
  // Plan/trial ended: an expired billing record grants nothing, even if a
  // package name is still present.
  const expires = toMillis(billing.expirationDate);
  if (expires !== undefined && expires <= nowMs) return { kind: 'none' };
  const cycle = billing.billingCycle?.trim().toUpperCase() ?? '';
  if (!RECURRING.has(cycle)) return { kind: 'skip', reason: `billing cycle ${cycle || 'unknown'} is not a subscription` };
  const trialStatus = billing.freeTrialInfo?.status?.trim().toUpperCase() ?? '';
  const trialEnd = toMillis(billing.freeTrialInfo?.endDate);
  const trial = trialStatus === 'IN_PROGRESS' && (trialEnd === undefined || trialEnd > nowMs);
  // A trial record that is not in progress, with no future paid expiration,
  // is an ended trial — never paid access. (Converted-to-paid has a future
  // expirationDate and falls through as paid below.)
  if (billing.freeTrialInfo && !trial && expires === undefined) return { kind: 'none' };
  if (trialStatus === 'IN_PROGRESS' && trialEnd !== undefined && trialEnd <= nowMs) return { kind: 'none' };
  const plan = planByProductId(productId, env) ?? CREDIT_PLANS[CREDIT_PLANS.length - 1];
  const started = toMillis(billing.timeStamp);
  if (started === undefined) return { kind: 'skip', reason: 'the plan has no purchase time' };
  if (trial) {
    return {
      kind: 'active',
      plan,
      productId,
      cycleKey: `trial.${productId}.${started}`,
      periodStart: new Date(started).toISOString(),
      periodEnd: new Date(trialEnd ?? started + 7 * 24 * 60 * 60 * 1000).toISOString(),
      autoRenewing: typeof billing.autoRenewing === 'boolean' ? billing.autoRenewing : null,
      invoiceId: billing.invoiceId?.trim() || null,
      billingCycle: cycle,
      trial: true,
      credits: TRIAL_CREDITS,
    };
  }
  const current = monthlyCycle(started, nowMs);
  return {
    kind: 'active',
    plan,
    productId,
    cycleKey: `${productId}.${started}.${current.index}`,
    periodStart: new Date(current.periodStart).toISOString(),
    periodEnd: new Date(current.periodEnd).toISOString(),
    autoRenewing: typeof billing.autoRenewing === 'boolean' ? billing.autoRenewing : null,
    invoiceId: billing.invoiceId?.trim() || null,
    billingCycle: cycle,
    trial: false,
    credits: plan.credits,
  };
}
