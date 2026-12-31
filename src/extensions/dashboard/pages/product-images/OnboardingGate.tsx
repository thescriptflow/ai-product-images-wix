import React, { useCallback, useEffect, useState, type FC, type ReactNode } from 'react';
import { Box, Button, Card, EmptyState, Loader, Page, Text } from '@wix/design-system';
import { fetchBilling, openPricingPage, type BillingCatalog } from './billing-client';

const FONT = "'Madefor', 'Helvetica Neue', Helvetica, Arial, sans-serif";
export const VIEW_ONBOARDING_EVENT = 'pa-ai-view-onboarding';

// Onboarding-done is keyed to the app instance (per install), never the user.
function doneKey(instanceId: string): string {
  return `pa-ai-onboarding-done:${instanceId}`;
}

const STEPS = ['Welcome', 'How it works', 'Discovery', 'Plans'] as const;
const DISCOVERY = [
  'Remove backgrounds',
  'Replace backgrounds',
  'Create AI lifestyle scenes',
  'Edit many products at once',
  'Publish better product photos',
  'Just exploring',
];

/** List block centered as a whole, text left-aligned inside (TN lesson). */
const PointList: FC<{ points: string[] }> = ({ points }) => (
  <div style={{ width: 'fit-content', maxWidth: 640, margin: '0 auto' }}>
    {points.map((point) => (
      <div key={point} style={{ textAlign: 'left', fontFamily: FONT, fontSize: 16, lineHeight: 1.6, color: '#162d3d' }}>
        {point}
      </div>
    ))}
  </div>
);

const PlanCards: FC<{ catalog: BillingCatalog }> = ({ catalog }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
      gap: 16,
      width: '100%',
      fontFamily: FONT,
      color: '#162d3d',
      textAlign: 'center',
    }}
  >
    {catalog.plans.map((plan) => {
      const current = catalog.currentPlan?.key === plan.key && !catalog.trial;
      return (
        <div key={plan.key} style={{ border: '1px solid #d6e4ec', borderRadius: 12, padding: 20, background: '#fff' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{plan.name}</div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>{plan.priceLabel}</div>
          <div style={{ fontSize: 14, color: '#5a6b7a', marginTop: 4 }}>or {plan.yearlyLabel}</div>
          <div style={{ margin: '16px 0' }}>
            <PointList points={plan.benefits.map((benefit) => `✓ ${benefit}`)} />
          </div>
          <Button
            disabled={current || !catalog.upgradeUrl}
            onClick={() => openPricingPage(catalog.upgradeUrl)}
          >
            {current ? 'Current plan' : 'Start 7-day free trial'}
          </Button>
        </div>
      );
    })}
  </div>
);

/**
 * Plan gate + onboarding. Loading or a failed check shows a loader / retry,
 * never an open dashboard. No plan and no trial: onboarding ends at plan
 * cards only. Trial: 5 credits total.
 */
export const OnboardingGate: FC<{ children: ReactNode }> = ({ children }) => {
  const [catalog, setCatalog] = useState<BillingCatalog | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [step, setStep] = useState(0);
  const [discovery, setDiscovery] = useState<string | undefined>();
  const [showOnboarding, setShowOnboarding] = useState<boolean | undefined>();

  const load = useCallback(() => {
    setError(undefined);
    setCatalog(undefined);
    setShowOnboarding(undefined);
    void fetchBilling()
      .then((billing) => {
        setCatalog(billing);
        if (!billing.instanceId) {
          setError('Could not identify this app installation.');
          return;
        }
        let done = false;
        try {
          done = window.localStorage.getItem(doneKey(billing.instanceId)) === '1';
        } catch {
          done = false;
        }
        // No plan/trial: onboarding always shows, from the start, every
        // time — including after a plan ends. Never an open dashboard.
        setShowOnboarding(!done || billing.planRequired);
        setStep(0);
      })
      .catch((loadError: unknown) => {
        console.error('Could not load billing for plan gate', loadError);
        setError(loadError instanceof Error ? loadError.message : 'Could not load plans.');
      });
  }, []);

  useEffect(() => {
    load();
    const view = () => {
      setStep(0);
      setShowOnboarding(true);
    };
    window.addEventListener(VIEW_ONBOARDING_EVENT, view);
    return () => window.removeEventListener(VIEW_ONBOARDING_EVENT, view);
  }, [load]);

  if (error) {
    return (
      <Page>
        <Page.Header title="PA AI Image Generator" />
        <Page.Content>
          <EmptyState title="Plans could not be loaded" subtitle={error}>
            <Button onClick={load}>Try again</Button>
          </EmptyState>
        </Page.Content>
      </Page>
    );
  }
  if (!catalog || showOnboarding === undefined) {
    return (
      <Page>
        <Page.Header title="PA AI Image Generator" />
        <Page.Content>
          <Loader text="Loading" />
        </Page.Content>
      </Page>
    );
  }
  if (!showOnboarding && !catalog.planRequired) return <>{children}</>;

  const finish = () => {
    if (catalog.instanceId) {
      try {
        window.localStorage.setItem(doneKey(catalog.instanceId), '1');
      } catch {
        // Storage blocked: onboarding may show again, dashboard still opens.
      }
    }
    if (!catalog.planRequired) setShowOnboarding(false);
  };

  return (
    <Page>
      <Page.Header title="PA AI Image Generator" />
      <Page.Content>
        <Card>
          <Card.Content>
            <div style={{ textAlign: 'center', fontFamily: FONT, color: '#162d3d', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 18, flexWrap: 'wrap' }}>
                {STEPS.map((label, index) => (
                  <span
                    key={label}
                    style={{
                      fontSize: 15,
                      fontWeight: index === step ? 700 : 400,
                      color: index === step ? '#b5502a' : '#5a6b7a',
                    }}
                  >
                    {index + 1}. {label}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: 14, color: '#5a6b7a', marginTop: 6 }}>Step {step + 1} of 4</div>

              {step === 0 && (
                <Box direction="vertical" gap="SP3" align="center">
                  <Text weight="bold" size="medium">Welcome to PA AI Image Generator</Text>
                  <Text>Turn plain product photos into clean, selling images with AI.</Text>
                </Box>
              )}
              {step === 1 && (
                <Box direction="vertical" gap="SP3" align="center">
                  <Text weight="bold" size="medium">How it works</Text>
                  <PointList
                    points={[
                      '1. Open a product and pick a photo.',
                      '2. Remove or replace the background (1 credit), or create an AI scene (2 credits).',
                      '3. Compare before and after, then publish to your store.',
                    ]}
                  />
                </Box>
              )}
              {step === 2 && (
                <Box direction="vertical" gap="SP3" align="center">
                  <Text weight="bold" size="medium">What do you want to do first?</Text>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: '100%' }}>
                    {DISCOVERY.map((option) => (
                      <Button
                        key={option}
                        priority={discovery === option ? 'primary' : 'secondary'}
                        onClick={() => setDiscovery(option)}
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                </Box>
              )}
              {step === 3 && (
                <Box direction="vertical" gap="SP3" align="center">
                  <Text weight="bold" size="medium">Plans</Text>
                  <Text>
                    {catalog.trial
                      ? 'Your 7-day free trial is active with 5 credits total.'
                      : 'Every plan starts with a 7-day free trial with 5 credits total. No free plan.'}
                  </Text>
                  <PlanCards catalog={catalog} />
                  <Text size="small" secondary>
                    Credits refill every billing month, including on yearly billing. AI scenes cost 2 credits each.
                  </Text>
                </Box>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 24 }}>
                {step > 0 && (
                  <Button priority="secondary" onClick={() => setStep(step - 1)}>
                    Back
                  </Button>
                )}
                {step < 3 ? (
                  <Button onClick={() => setStep(step + 1)}>Next</Button>
                ) : (
                  !catalog.planRequired && <Button onClick={finish}>Open dashboard</Button>
                )}
                {step === 3 && catalog.planRequired && (
                  <Button priority="secondary" onClick={load}>
                    I subscribed — refresh
                  </Button>
                )}
              </div>
              <div style={{ fontSize: 12, color: '#7a92a5', marginTop: 16 }}>
                {catalog.gateVersion ?? 'gate marker missing (old backend)'} · access: {catalog.access ?? 'unknown'}
                {catalog.productId ? ` · plan: ${catalog.productId}` : ''}
                {catalog.trialStatus ? ` · trial: ${catalog.trialStatus}` : ''}
              </div>
            </div>
          </Card.Content>
        </Card>
      </Page.Content>
    </Page>
  );
};
