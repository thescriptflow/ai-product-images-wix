import { httpClient } from '@wix/essentials';
import { planOffers } from '../../../../billing/plans';

export interface CreditPlanOffer {
  key: 'starter' | 'pro' | 'business';
  credits: number;
  name: string;
  priceLabel: string;
  yearlyLabel: string;
  benefits: string[];
  productId: string;
}

export interface SubscriptionCredits {
  plan: string;
  credits: number;
  periodStart: string | null;
  periodEnd: string | null;
  autoRenewing: boolean | null;
}

export interface CurrentPlan {
  productId: string;
  key: CreditPlanOffer['key'] | null;
  name: string;
  credits: number | null;
  autoRenewing: boolean | null;
}

export interface BillingCatalog {
  balance: number | null;
  subscription: SubscriptionCredits | null;
  currentPlan: CurrentPlan | null;
  plans: CreditPlanOffer[];
  upgradeUrl: string | null;
  instanceId: string | null;
  planRequired: boolean;
  trial: boolean;
  gateVersion?: string;
  access?: 'paid' | 'trial' | 'none';
  isFree?: boolean | null;
  productId?: string | null;
  trialStatus?: string | null;
  trialEndDate?: string | null;
}

function endpointUrl(): string {
  return new URL('/api/billing', import.meta.url).href;
}

async function readError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error;
    }
  } catch (error) {
    console.error('Could not read billing API error', error);
  }
  return `Billing request failed (${response.status})`;
}

export async function fetchBilling(): Promise<BillingCatalog> {
  const response = await httpClient.fetchWithAuth(endpointUrl());
  if (!response.ok) throw new Error(await readError(response));
  const raw = (await response.json()) as Partial<BillingCatalog>;
  // Fail closed on version skew: an old backend that does not send
  // planRequired/access must never be read as "plan not required".
  const access = raw.access === 'paid' || raw.access === 'trial' ? raw.access : 'none';
  return {
    ...raw,
    balance: access === 'none' ? null : (raw.balance ?? null),
    subscription: access === 'none' ? null : (raw.subscription ?? null),
    currentPlan: access === 'none' ? null : (raw.currentPlan ?? null),
    // Never render legacy plans from an old
    // backend bundle: only the current paid catalog may reach the UI.
    plans:
      Array.isArray(raw.plans) &&
      raw.plans.length === 3 &&
      raw.plans.every((plan) => ['Starter', 'Pro', 'Business'].includes(plan.name))
        ? raw.plans
        : (planOffers({}) as CreditPlanOffer[]),
    upgradeUrl: raw.upgradeUrl ?? null,
    instanceId: raw.instanceId ?? null,
    access,
    trial: access === 'trial',
    planRequired: !(raw.planRequired === false && access !== 'none'),
  } as BillingCatalog;
}

/** Opens the Wix pricing page for this app in a new tab, as Wix requires. */
export function openPricingPage(url: string | null): void {
  if (!url || !url.startsWith('https://www.wix.com/apps/upgrade/')) {
    throw new Error('The Wix pricing page is unavailable right now. Please try again shortly.');
  }
  const tab = window.open(url, '_blank', 'noopener,noreferrer');
  if (!tab) window.location.assign(url);
}
