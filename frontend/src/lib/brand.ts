/**
 * Single source of truth for every user-facing brand string.
 *
 * The storefront ships as "Northline Studio", but the name is a deployment concern:
 * the default below can be replaced entirely with `VITE_BRAND_*` environment values
 * without touching any component. Internal identifiers (storage keys, API paths,
 * Docker names) are deliberately generic and never derive from this object.
 */

type BrandEnv = Record<string, string | undefined>;

const env = import.meta.env as BrandEnv;

function read(key: string): string | undefined {
  const value = env[key];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const name = read('VITE_BRAND_NAME') ?? 'Northline Studio';

export const BRAND = {
  name,
  wordmark: read('VITE_BRAND_WORDMARK') ?? 'NORTHLINE',
  subtitle: read('VITE_BRAND_SUBTITLE') ?? 'Studio',
  opsSubtitle: read('VITE_BRAND_OPS_SUBTITLE') ?? 'Operations',
  shortMark: read('VITE_BRAND_SHORT_MARK') ?? 'N',
  initials: read('VITE_BRAND_INITIALS') ?? 'NS',
  slug: read('VITE_BRAND_SLUG') ?? 'northline',
  pageTitle: read('VITE_BRAND_PAGE_TITLE') ?? `${name} | Clothing Store`,
  tagline:
    read('VITE_BRAND_TAGLINE') ??
    'Considered wardrobe essentials made for repeat wear. Designed in Ho Chi Minh City.',
  location: read('VITE_BRAND_LOCATION') ?? '12 Nguyen Hue, District 1, HCMC',
  contactEmail: read('VITE_BRAND_CONTACT_EMAIL') ?? 'hello@northline.studio',
  contactPhone: read('VITE_BRAND_CONTACT_PHONE') ?? '0901 234 567',
  contactAddress: read('VITE_BRAND_CONTACT_ADDRESS') ?? '12 Nguyen Hue, District 1, HCMC',
  socialHandle: read('VITE_BRAND_SOCIAL_HANDLE') ?? '@northline.studio',
  supportHours: read('VITE_BRAND_SUPPORT_HOURS') ?? '09:00–21:00',
  bankName: read('VITE_BRAND_BANK_NAME') ?? 'Vietcombank',
  bankAccountNumber: read('VITE_BRAND_BANK_ACCOUNT_NUMBER') ?? '0123 456 789',
  bankAccountHolder: read('VITE_BRAND_BANK_ACCOUNT_HOLDER') ?? 'NORTHLINE STUDIO',
  skuPlaceholder: read('VITE_BRAND_SKU_PLACEHOLDER') ?? 'SKU-SHIRT-BLK-M',
} as const;

export type Brand = typeof BRAND;
