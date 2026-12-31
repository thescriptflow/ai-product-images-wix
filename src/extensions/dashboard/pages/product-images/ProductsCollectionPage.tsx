import React, { useEffect, useRef, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Box, Button, Card, Image, Text } from '@wix/design-system';
import { dashboard } from '@wix/dashboard';
import {
  CollectionEmptyState,
  CollectionErrorState,
  CollectionNoResultsState,
  CollectionSearch,
  CollectionToolbarFilters,
  MultiBulkActionToolbar,
  MultiSelectCheckboxFilter,
  Table,
  stringsArrayFilter,
  useStaticListFilterCollection,
  useTableCollection,
  useWixPatternsContainer,
} from '@wix/patterns';
import { CollectionPage } from '@wix/patterns/page';
import { usePatternsNavigate } from '@wix/patterns/router';
import { CreditCard } from '@wix/wix-ui-icons-common';
import { Sparkles } from '@wix/wix-ui-icons-common/lazy';
import { fetchBilling } from './billing-client';
import { VIEW_ONBOARDING_EVENT } from './OnboardingGate';
import { defaultPrompt, fetchCredits, processProductImage } from './image-client';
import {
  fetchProductsPage,
  type CatalogProduct,
  type CatalogProductType,
} from './products-api';

const TYPE_LABELS: Record<CatalogProductType, string> = {
  PHYSICAL: 'Physical',
  DIGITAL: 'Digital',
};

const productTypeFilter = stringsArrayFilter<CatalogProductType>({
  name: 'productType',
  itemKey: (value) => value,
  itemName: (value) => TYPE_LABELS[value],
});

const FONT = "'Madefor', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const ACCENT = '#b5502a';

const MORE_APPS: { name: string; description: string; url?: string; icon: string; iconBg: string; logo?: string }[] = [
  {
    name: 'Claude Connector',
    description: 'AI copilot for store tasks, SEO audits, and content creation.',
    url: 'https://www.wix.com/app-market/034234bf-ff1e-42d9-8bdc-6f6da24de88f',
    icon: '✳',
    iconBg: '#b5502a',
    logo: 'data:image/jpeg;base64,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',
  },
  {
    name: 'TN Term and Condition Checkbox',
    description: 'Add a terms and conditions checkbox to your cart and checkout.',
    url: 'https://www.wix.com/app-market/thescriptflow-tn-term-and-condition-checkbox',
    icon: '✓',
    iconBg: '#2e5bff',
    logo: 'data:image/jpeg;base64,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',
  },
  {
    name: 'PA Image Watermark',
    description: 'Protect your product photos with automatic watermarks.',
    url: 'https://www.wix.com/app-market/thescriptflow-pa-image-watermark',
    icon: '▣',
    iconBg: '#7c3aed',
    logo: 'data:image/jpeg;base64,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',
  },
  {
    name: 'PA Reddit Ads',
    description: 'Connect your store to Reddit Ads and track campaigns.',
    icon: '↗',
    iconBg: '#ff4500',
    logo: 'data:image/jpeg;base64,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',
    // No public App Market link yet — app is still in review.
  },
];

const MoreApps: FC = () => (
  <Card>
    <Card.Header title="More apps from us" subtitle="Our most popular apps" />
    <Card.Content>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          gap: 16,
          fontFamily: FONT,
          color: '#162d3d',
        }}
      >
        {MORE_APPS.map((app) => (
          <div
            key={app.name}
            style={{
              background: '#fff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '16px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {app.logo ? (
                <img
                  src={app.logo}
                  alt={app.name}
                  style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                />
              ) : (
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: app.iconBg,
                    color: '#fff',
                    fontSize: 20,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {app.icon}
                </div>
              )}
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{app.name}</div>
                <div style={{ fontSize: 14, color: '#5a6b7a', marginTop: 4 }}>{app.description}</div>
              </div>
            </div>
            {app.url ? (
              <a
                href={app.url}
                target="_blank"
                rel="noreferrer"
                style={{ color: ACCENT, fontSize: 15, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}
              >
                View
              </a>
            ) : (
              <span style={{ color: '#7a92a5', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>Coming soon</span>
            )}
          </div>
        ))}
      </div>
    </Card.Content>
  </Card>
);

const ReviewBox: FC = () => (
  <div
    style={{
      background: '#fff',
      border: '1px solid #e2e8f0',
      borderRadius: 12,
      padding: '12px 16px',
      fontFamily: FONT,
      color: '#162d3d',
      whiteSpace: 'nowrap',
    }}
  >
    <div style={{ fontSize: 15, fontWeight: 700 }}>Love our app?</div>
    <a
      href="https://www.wix.com/app-market/daa76557-f2cc-4d12-8993-97f3a766f87a"
      target="_blank"
      rel="noreferrer"
      style={{ color: ACCENT, fontSize: 14, textDecoration: 'underline' }}
    >
      Leave an honest review
    </a>
  </div>
);

export const ProductsCollectionPage = () => {
  const navigate = useNavigate();
  const { navigateToEntityPage } = usePatternsNavigate<CatalogProduct>();
  const { errorHandler } = useWixPatternsContainer();
  const [creditsLabel, setCreditsLabel] = useState('Credits …');
  const batchRef = useRef(false);

  useEffect(() => {
    // Support live-chat widget (tawk.to) for PA AI Image Generator (per-app widget).
    try {
      const w = window as any;
      if (!w.__paAiImageTawkLoaded && !document.querySelector('script[src*="embed.tawk.to"]')) {
        w.__paAiImageTawkLoaded = true;
        const s = document.createElement('script');
        s.src = 'https://embed.tawk.to/6b30e3d7d37e0e441077d3a2/1karfk13j';
        s.async = true;
        s.charset = 'UTF-8';
        s.setAttribute('crossorigin', '*');
        document.body.appendChild(s);
      }
    } catch {
      // A blocked chat script must never break the app.
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchBilling()
      .then((billing) => {
        if (!active) return;
        setCreditsLabel(typeof billing.balance === 'number' ? `${billing.balance} credits${billing.trial ? ' · trial' : ''}` : 'Credits unavailable');
      })
      .catch((error: unknown) => {
        console.error('Could not load credits', error);
        void fetchCredits()
          .then((credits) => {
            if (active) setCreditsLabel(`${credits.creditsRemaining} credits`);
          })
          .catch(() => {
            if (active) setCreditsLabel('Credits unavailable');
          });
      });
    return () => {
      active = false;
    };
  }, []);

  const state = useTableCollection<CatalogProduct, { productType: typeof productTypeFilter }>({
    queryName: 'catalog-products',
    paginationMode: 'cursor',
    itemKey: (item) => item.id,
    itemName: (item) => item.name,
    filters: { productType: productTypeFilter },
    fetchData: (query) =>
      fetchProductsPage({
        limit: query.limit,
        cursor: query.cursor ?? undefined,
        search: query.search,
        filters: { productType: query.filters.productType },
      }),
    fetchErrorMessage: ({ err }) =>
      err instanceof Error ? err.message : 'Failed to load products',
  });

  const typeOptions = useStaticListFilterCollection(productTypeFilter, ['PHYSICAL', 'DIGITAL']);

  const applyScene = async (selected: CatalogProduct[]) => {
    const withPhotos = selected.filter((product) => product.imageUrl);
    if (withPhotos.length === 0) {
      dashboard.showToast({
        message: 'Select a product that already has a photo.',
        type: 'warning',
      });
      return;
    }
    if (batchRef.current) return;
    batchRef.current = true;
    let lastCredits = creditsLabel;
    try {
      for (const product of withPhotos) {
        const result = await processProductImage({
          action: 'ai-scene',
          productId: product.id,
          productName: product.name,
          ...(product.imageUrl ? { imageUrl: product.imageUrl } : {}),
          prompt: defaultPrompt('ai-scene'),
        });
        if (typeof result.creditsRemaining === 'number') lastCredits = `${result.creditsRemaining} credits`;
      }
      setCreditsLabel(lastCredits);
      dashboard.showToast({
        message: `Previewed an AI scene for ${withPhotos.length} product${withPhotos.length === 1 ? '' : 's'}. Open a product to compare before and after.`,
        type: 'success',
      });
    } catch (error) {
      console.error('Batch AI scene failed', error);
      dashboard.showToast({
        message: error instanceof Error ? error.message : 'Batch AI scene failed',
        type: 'error',
      });
      try {
        const credits = await fetchCredits();
        setCreditsLabel(`${credits.creditsRemaining} credits`);
      } catch (refreshError) {
        console.error('Could not refresh credits', refreshError);
      }
    } finally {
      batchRef.current = false;
    }
  };

  return (
    <CollectionPage>
      <CollectionPage.Header
        title={{
          text: 'PA AI Image Generator',
          hideTotal: true,
          badges: [{ text: creditsLabel, skin: 'premium' }],
        }}
        subtitle={{
          text: 'Open a product to remove or replace the background, preview a lifestyle scene, and compare it with the current photo.',
        }}
      />
      <CollectionPage.Content>
        <Box paddingBottom="SP3">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <ReviewBox />
            <div style={{ display: 'flex', gap: 10 }}>
              <Button
                skin="standard"
                size="medium"
                onClick={() => window.dispatchEvent(new Event(VIEW_ONBOARDING_EVENT))}
              >
                View onboarding
              </Button>
              <Button skin="standard" size="medium" prefixIcon={<CreditCard />} onClick={() => navigate('/credits')}>
                Plans &amp; credits
              </Button>
            </div>
          </div>
        </Box>
        <Table
          state={state}
          horizontalScroll
          search={<CollectionSearch placeholder="Search by product name" />}
          filters={
            <CollectionToolbarFilters>
              <MultiSelectCheckboxFilter
                filter={productTypeFilter}
                collection={typeOptions}
                toolbarItemProps={{ label: 'Product type' }}
                accordionItemProps={{ label: 'Product type' }}
              />
            </CollectionToolbarFilters>
          }
          bulkActionToolbar={({ selectedValues }) => (
            <MultiBulkActionToolbar
              primaryActionItems={[
                {
                  label: 'AI scene',
                  prefixIcon: <Sparkles />,
                  onClick: () => {
                    void applyScene(selectedValues);
                  },
                },
              ]}
            />
          )}
          emptyState={
            <CollectionEmptyState
              title="No products yet"
              subtitle="Products from Wix Stores show up here. Hidden products stay out of this list until the app can read them."
            />
          }
          noResultsState={
            <CollectionNoResultsState
              title="No products match"
              subtitle="Name search matches the start of the name on a classic catalog, and the product name on the current catalog. Clear the product type filter to widen the list."
            />
          }
          errorState={(err, { retry }) => {
            const resolved = errorHandler.getResolvedError?.(err);
            return (
              <CollectionErrorState
                title="Couldn't load products"
                subtitle={resolved?.message}
                requestId={resolved?.requestId}
                action={{ text: 'Retry', onClick: retry }}
              />
            );
          }}
          onRowClick={(item) =>
            navigateToEntityPage({ path: `/${item.id}`, entity: item })
          }
          columns={[
            {
              id: 'image',
              title: '',
              width: '72px',
              mobile: { column: 'image' },
              render: (item) =>
                item.imageUrl ? (
                  <Image src={item.imageUrl} width="48px" height="48px" alt="" fit="cover" />
                ) : (
                  <Text size="tiny">No photo</Text>
                ),
            },
            {
              id: 'name',
              title: 'Name',
              render: (item) => item.name,
              mobile: { column: 'first', order: 1 },
            },
            {
              id: 'visibility',
              title: 'Visibility',
              render: (item) => (
                <Badge size="small" skin={item.visibility === 'VISIBLE' ? 'success' : 'neutral'}>
                  {item.visibility === 'VISIBLE' ? 'Visible' : 'Hidden'}
                </Badge>
              ),
              mobile: { column: 'second' },
            },
          ]}
        />
        <div style={{ marginTop: 24 }}>
          <MoreApps />
        </div>
      </CollectionPage.Content>
    </CollectionPage>
  );
};
