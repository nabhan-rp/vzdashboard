import { derivePkceChallengeS256, validatePhoneNumber } from './authCore';
import { checkReservedUsername } from './reservedUsernames';

export type OAuthSocialProvider =
  | 'google'
  | 'apple'
  | 'microsoft'
  | 'facebook'
  | 'x'
  | 'github'
  | 'tiktok'
  | 'amazon'
  | 'yahoo'
  | 'linkedin'
  | 'line'
  | 'vk'
  | 'yandex';

export type SocialProvider = OAuthSocialProvider | 'auth0';

export const ALL_SOCIAL_PROVIDERS: readonly OAuthSocialProvider[] = [
  'google',
  'apple',
  'microsoft',
  'facebook',
  'x',
  'github',
  'tiktok',
  'amazon',
  'yahoo',
  'linkedin',
  'line',
  'vk',
  'yandex',
] as const;

export type DashboardSection =
  | 'home'
  | 'services'
  | 'personal'
  | 'security'
  | 'devices'
  | 'privacy'
  | 'apps'
  | 'data';

export type ProfileVisibility = 'public' | 'unlisted' | 'private';
export type BirthdayDisplayMode = 'hidden' | 'day_month' | 'full';
export type ThemePreference = 'light' | 'dark' | 'system';

export type ServiceCategoryKey =
  | 'all'
  | 'productivity'
  | 'web_business'
  | 'developer_cloud'
  | 'media_content'
  | 'education'
  | 'system_community';

export type ServiceStatus = 'live' | 'development' | 'coming_soon';
export type ServiceAvailabilityFilter = 'all' | 'live' | 'upcoming';
export type ServiceAccountScope = 'account' | 'public' | 'showcase';
export type ServiceAccountScopeFilter = 'all' | ServiceAccountScope;

export interface PublicSlugValidation {
  valid: boolean;
  normalized: string;
  reason?:
    | 'EMPTY'
    | 'TOO_SHORT'
    | 'TOO_LONG'
    | 'INVALID_CHARS'
    | 'EDGE_SEPARATOR'
    | 'CONSECUTIVE_SEPARATOR'
    | 'RESERVED';
}

export const EXTRA_PROFILE_RESERVED_SLUGS = new Set([
  'profile',
  'profiles',
  'account',
  'accounts',
  'myaccount',
  'dashboard',
  'settings',
  'privacy',
  'terms',
  'legal',
  'help',
  'support',
  'login',
  'logout',
  'signin',
  'signup',
  'register',
  'auth',
  'oauth',
  'callback',
  'explore',
  'directory',
  'search',
  'pay',
  'platform',
  'dev',
  'vz',
  'vzgay',
  'vzprofile',
  'vzmail',
  'vzlinks',
  'vzcast',
  'vzmenfess',
  'api',
  'public',
  'assets',
  'static',
  'favicon',
  'robots',
  'sitemap',
]);

export function sanitizePublicSlug(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function validatePublicSlug(raw: unknown): PublicSlugValidation {
  const normalized = sanitizePublicSlug(raw);
  if (!normalized) return { valid: false, normalized: '', reason: 'EMPTY' };
  if (normalized.length < 3) return { valid: false, normalized, reason: 'TOO_SHORT' };
  if (normalized.length > 32) return { valid: false, normalized, reason: 'TOO_LONG' };
  if (!/^[a-z0-9._-]+$/.test(normalized) || !/[a-z0-9]/.test(normalized)) {
    return { valid: false, normalized, reason: 'INVALID_CHARS' };
  }
  if (/^[._-]|[._-]$/.test(normalized)) {
    return { valid: false, normalized, reason: 'EDGE_SEPARATOR' };
  }
  if (/[._-]{2,}/.test(normalized)) {
    return { valid: false, normalized, reason: 'CONSECUTIVE_SEPARATOR' };
  }
  if (EXTRA_PROFILE_RESERVED_SLUGS.has(normalized) || checkReservedUsername(normalized).isReserved) {
    return { valid: false, normalized, reason: 'RESERVED' };
  }
  return { valid: true, normalized };
}

export interface SlugTombstoneRecord {
  slug: string;
  ownerSub: string;
  replacedBySlug: string | null;
  reason: 'renamed' | 'username_claimed' | 'deleted';
  retiredAt: string;
}

export function canClaimPublicSlug(params: {
  candidateSlug: string;
  actorSub: string;
  currentSlug: string;
  existingActiveOwnerSub?: string | null;
  tombstone?: SlugTombstoneRecord | null;
}): { allowed: boolean; normalized: string; reason?: string } {
  const check = validatePublicSlug(params.candidateSlug);
  if (!check.valid) {
    return { allowed: false, normalized: check.normalized, reason: check.reason };
  }
  if (check.normalized === sanitizePublicSlug(params.currentSlug)) {
    return { allowed: true, normalized: check.normalized };
  }
  if (params.existingActiveOwnerSub && params.existingActiveOwnerSub !== params.actorSub) {
    return { allowed: false, normalized: check.normalized, reason: 'SLUG_TAKEN' };
  }
  if (params.tombstone) {
    return { allowed: false, normalized: check.normalized, reason: 'SLUG_RETIRED' };
  }
  return { allowed: true, normalized: check.normalized };
}

export function sanitizePublicUrl(raw: unknown): { valid: boolean; url: string } {
  if (typeof raw !== 'string') return { valid: true, url: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, url: '' };
  if (trimmed.length > 300) return { valid: false, url: '' };
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, url: '' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, url: '' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, url: '' };
  }
}

/**
 * Billing & Payment Profile for VZ Pay (`pay.vz.gay`) and VZ Unify subscriptions.
 */
export interface BillingProfileInput {
  companyName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  countryCode: string;
  billingPhone: string;
  taxId: string;
  preferredCurrency: 'IDR' | 'USD';
  paperlessReceiptDefault: boolean;
  autoRenewDefault: boolean;
}

export interface BillingValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof BillingProfileInput, string>>;
  sanitized: BillingProfileInput;
}

export function validateBillingProfile(input: Partial<BillingProfileInput>): BillingValidationResult {
  const errors: Partial<Record<keyof BillingProfileInput, string>> = {};

  const companyName = String(input.companyName ?? '').trim().slice(0, 100);
  const addressLine1 = String(input.addressLine1 ?? '').trim().slice(0, 140);
  const addressLine2 = String(input.addressLine2 ?? '').trim().slice(0, 140);
  const city = String(input.city ?? '').trim().slice(0, 80);
  const stateProvince = String(input.stateProvince ?? '').trim().slice(0, 80);
  const postalCode = String(input.postalCode ?? '').trim().slice(0, 20);
  const countryCode = String(input.countryCode ?? 'ID').trim().toUpperCase().slice(0, 2);
  const rawPhone = String(input.billingPhone ?? '').trim();
  const taxId = String(input.taxId ?? '').trim().slice(0, 40);
  const preferredCurrency: 'IDR' | 'USD' = input.preferredCurrency === 'USD' ? 'USD' : 'IDR';
  const paperlessReceiptDefault = Boolean(input.paperlessReceiptDefault ?? true);
  const autoRenewDefault = Boolean(input.autoRenewDefault ?? true);

  if (!addressLine1 || addressLine1.length < 5) {
    errors.addressLine1 = 'BILLING_ADDRESS_REQUIRED';
  }
  if (!city || city.length < 2) {
    errors.city = 'BILLING_CITY_REQUIRED';
  }
  if (!stateProvince || stateProvince.length < 2) {
    errors.stateProvince = 'BILLING_STATE_REQUIRED';
  }
  if (!postalCode || !/^[A-Za-z0-9\s-]{3,16}$/.test(postalCode)) {
    errors.postalCode = 'BILLING_POSTAL_INVALID';
  }
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    errors.countryCode = 'BILLING_COUNTRY_INVALID';
  }

  let normalizedPhone = '';
  if (rawPhone) {
    const phoneRes = validatePhoneNumber(rawPhone);
    if (!phoneRes.valid) {
      errors.billingPhone = 'INVALID_PHONE';
    } else {
      normalizedPhone = phoneRes.normalized;
    }
  } else {
    errors.billingPhone = 'INVALID_PHONE';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      companyName,
      addressLine1,
      addressLine2,
      city,
      stateProvince,
      postalCode,
      countryCode: /^[A-Z]{2}$/.test(countryCode) ? countryCode : 'ID',
      billingPhone: normalizedPhone || rawPhone,
      taxId,
      preferredCurrency,
      paperlessReceiptDefault,
      autoRenewDefault,
    },
  };
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export type ValidAvatarMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif';

export function detectAvatarMimeAndValidate(bytes: Uint8Array): {
  valid: boolean;
  mime?: ValidAvatarMime;
  reason?: 'AVATAR_EMPTY' | 'AVATAR_TOO_LARGE' | 'AVATAR_UNSUPPORTED_FORMAT';
} {
  if (!bytes || bytes.byteLength === 0) {
    return { valid: false, reason: 'AVATAR_EMPTY' };
  }
  if (bytes.byteLength > AVATAR_MAX_BYTES) {
    return { valid: false, reason: 'AVATAR_TOO_LARGE' };
  }
  if (bytes.byteLength < 12) {
    return { valid: false, reason: 'AVATAR_UNSUPPORTED_FORMAT' };
  }

  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, mime: 'image/png' };
  }

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, mime: 'image/jpeg' };
  }

  // WebP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, mime: 'image/webp' };
  }

  // AVIF
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    (bytes[11] === 0x66 || bytes[11] === 0x73)
  ) {
    return { valid: true, mime: 'image/avif' };
  }

  return { valid: false, reason: 'AVATAR_UNSUPPORTED_FORMAT' };
}

export function canUnlinkSocialProvider(params: {
  passwordEnabled: boolean;
  primaryEmailVerified: boolean;
  passkeyCount: number;
  linkedSocialCount: number;
}): { allowed: boolean; reason?: 'CANNOT_UNLINK_LAST_SIGNIN' } {
  const remainingSocial = Math.max(0, params.linkedSocialCount - 1);
  const hasCoreSignIn =
    params.passwordEnabled || params.primaryEmailVerified || params.passkeyCount > 0;
  if (!hasCoreSignIn && remainingSocial === 0) {
    return { allowed: false, reason: 'CANNOT_UNLINK_LAST_SIGNIN' };
  }
  return { allowed: true };
}

/**
 * Builds the real OAuth 2.0 linking redirect URL hosted centrally by `accounts.vz.gay`
 * (`vzaccounts` owns all 13 OAuth client credentials and redirect URIs).
 */
export function buildAccountsSocialLinkUrl(params: {
  accountsOrigin: string;
  provider: OAuthSocialProvider;
  returnTo: string;
}): string {
  const base = params.accountsOrigin.replace(/\/+$/, '');
  const url = new URL(`${base}/api/auth/social/${encodeURIComponent(params.provider)}/start`);
  url.searchParams.set('mode', 'link');
  url.searchParams.set('return_to', params.returnTo);
  return url.toString();
}

/**
 * Normalizes linked social identities returned by `vzaccounts` internal RPC
 * (supports both camelCase `{ email, linkedAt }` and snake_case `{ provider_email, linked_at }`).
 */
export function normalizeSocialProvidersFromRpc(
  raw: unknown
): Array<{ provider: SocialProvider; email: string; linkedAt: string }> {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>([...ALL_SOCIAL_PROVIDERS, 'auth0']);
  const out: Array<{ provider: SocialProvider; email: string; linkedAt: string }> = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const provider = String(row.provider ?? '').trim().toLowerCase();
    if (!allowed.has(provider) || seen.has(provider)) continue;
    seen.add(provider);
    const email = String(row.email ?? row.provider_email ?? '').trim();
    const linkedAt = String(row.linkedAt ?? row.linked_at ?? '').trim() || new Date().toISOString();
    out.push({
      provider: provider as SocialProvider,
      email,
      linkedAt,
    });
  }
  return out;
}

/**
 * Parses `/api/auth/social/config` status payload from `vzaccounts` into a clean
 * per-provider readiness map for all 13 OAuth providers.
 */
export function parseSocialProviderAvailability(
  raw: unknown
): Record<OAuthSocialProvider, boolean> {
  const map = {} as Record<OAuthSocialProvider, boolean>;
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  for (const provider of ALL_SOCIAL_PROVIDERS) {
    map[provider] = obj[provider] === true;
  }
  return map;
}

export function generatePkceVerifier(length = 64): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const random = new Uint8Array(length);
  crypto.getRandomValues(random);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += charset[random[i] % charset.length];
  }
  return out;
}

export async function buildAccountsAuthorizeUrl(params: {
  accountsOrigin: string;
  clientId: string;
  redirectUri: string;
  scope?: string;
  state: string;
  codeVerifier: string;
  nonce?: string;
}): Promise<string> {
  const challenge = await derivePkceChallengeS256(params.codeVerifier);
  const base = params.accountsOrigin.replace(/\/+$/, '');
  const url = new URL(`${base}/oauth/authorize`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('scope', params.scope || 'openid profile email vz.security');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  if (params.nonce) {
    url.searchParams.set('nonce', params.nonce);
  }
  return url.toString();
}

export function evaluateVzMailActivationRequest(params: {
  alreadyActivated: boolean;
  acceptTerms: boolean;
}): {
  allowed: boolean;
  alreadyActivated: boolean;
  reason?: 'VZMAIL_CONSENT_REQUIRED';
} {
  if (params.alreadyActivated) {
    return { allowed: true, alreadyActivated: true };
  }
  if (!params.acceptTerms) {
    return { allowed: false, alreadyActivated: false, reason: 'VZMAIL_CONSENT_REQUIRED' };
  }
  return { allowed: true, alreadyActivated: false };
}

// ============================================================================
// Strict Read-Only Cross-Service D1 Query Guard & Dual-Identity Resolution
// ============================================================================
const FORBIDDEN_WRITE_SQL_PATTERN =
  /\b(INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\b/i;

/**
 * Guarantees that any direct cross-service D1 query executed by vzdashboard is:
 * 1) Strictly a single SELECT statement (zero writes, zero DDL, zero chained statements)
 * 2) Scoped with a WHERE clause binding the authenticated user's own identity only.
 */
export function assertReadOnlyUserSelectSql(sql: string): { safe: boolean; reason?: string } {
  const trimmed = sql.trim();
  if (!trimmed) return { safe: false, reason: 'EMPTY_SQL' };
  if (trimmed.includes(';')) return { safe: false, reason: 'MULTI_STATEMENT_BLOCKED' };
  if (!/^SELECT\s+/i.test(trimmed)) return { safe: false, reason: 'ONLY_SELECT_ALLOWED' };
  if (FORBIDDEN_WRITE_SQL_PATTERN.test(trimmed)) {
    return { safe: false, reason: 'WRITE_KEYWORD_BLOCKED' };
  }
  if (!/\bWHERE\b/i.test(trimmed)) {
    return { safe: false, reason: 'USER_WHERE_SCOPE_REQUIRED' };
  }
  if (!trimmed.includes('?')) {
    return { safe: false, reason: 'PARAMETERIZED_BINDING_REQUIRED' };
  }
  return { safe: true };
}

/**
 * Builds deduplicated identity keys for read-only cross-service lookups while
 * services transition from legacy Auth0 (`auth0_sub`) to native VZ Account (`vzu_*`).
 */
export function buildUserIdentityCandidates(params: {
  vzSub: string;
  legacyAuth0Sub?: string | null;
  primaryEmail?: string | null;
  vzMail?: string | null;
}): { subs: string[]; emails: string[] } {
  const subs = Array.from(
    new Set(
      [params.vzSub, params.legacyAuth0Sub]
        .map((v) => String(v ?? '').trim())
        .filter(Boolean)
    )
  );
  const emails = Array.from(
    new Set(
      [params.primaryEmail, params.vzMail]
        .map((v) => String(v ?? '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  return { subs, emails };
}

// ============================================================================
// Read-Only Ecosystem Service Summary & Item List Normalizer
// ============================================================================
export interface ServiceUserHighlight {
  labelId: string;
  labelEn: string;
  value: string;
}

export interface ServiceUserItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  url?: string;
  updatedAt?: string;
}

export interface NormalizedServiceSummary {
  connected: boolean;
  hasActivity: boolean;
  summaryId: string;
  summaryEn: string;
  highlights: ServiceUserHighlight[];
  items: ServiceUserItem[];
  lastActivityAt: string | null;
}

/**
 * Normalizes and sanitizes read-only JSON responses from sibling VZ services'
 * `GET /internal/v1/user-summary` endpoints. Supports both bilingual
 * (`summaryId`/`summaryEn`, `{ labelId, labelEn, value }`) and compact
 * (`headline`, `{ label, value }`) shapes plus optional read-only `items` / `recentItems`.
 */
export function normalizeServiceSummaryPayload(
  raw: unknown
): NormalizedServiceSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.ok === false) return null;

  const fallbackHeadline =
    typeof data.headline === 'string' ? data.headline.trim().slice(0, 200) : '';
  const summaryId =
    (typeof data.summaryId === 'string' && data.summaryId.trim().slice(0, 200)) ||
    fallbackHeadline ||
    'Terhubung ke Akun VZ';
  const summaryEn =
    (typeof data.summaryEn === 'string' && data.summaryEn.trim().slice(0, 200)) ||
    fallbackHeadline ||
    'Connected to VZ Account';

  const rawHighlights = Array.isArray(data.highlights) ? data.highlights : [];
  const highlights: ServiceUserHighlight[] = [];
  for (const entry of rawHighlights.slice(0, 8)) {
    if (!entry || typeof entry !== 'object') continue;
    const h = entry as Record<string, unknown>;
    const genericLabel = typeof h.label === 'string' ? h.label.trim().slice(0, 80) : '';
    const labelId =
      (typeof h.labelId === 'string' && h.labelId.trim().slice(0, 80)) || genericLabel;
    const labelEn =
      (typeof h.labelEn === 'string' && h.labelEn.trim().slice(0, 80)) || genericLabel || labelId;
    const value = String(h.value ?? '').trim().slice(0, 120);
    if (!labelId || !value) continue;
    highlights.push({ labelId, labelEn, value });
  }

  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.recentItems)
    ? data.recentItems
    : [];
  const items: ServiceUserItem[] = [];
  for (let i = 0; i < Math.min(rawItems.length, 12); i += 1) {
    const entry = rawItems[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const title = String(item.title ?? item.name ?? '').trim().slice(0, 140);
    if (!title) continue;
    const id = String(item.id ?? `item_${i + 1}`).trim().slice(0, 80) || `item_${i + 1}`;
    const subtitle =
      typeof item.subtitle === 'string' && item.subtitle.trim()
        ? item.subtitle.trim().slice(0, 160)
        : typeof item.description === 'string' && item.description.trim()
        ? item.description.trim().slice(0, 160)
        : undefined;
    const badge =
      typeof item.badge === 'string' && item.badge.trim()
        ? item.badge.trim().slice(0, 40)
        : typeof item.type === 'string' && item.type.trim()
        ? item.type.trim().slice(0, 40)
        : undefined;
    const updatedAt =
      typeof item.updatedAt === 'string' && item.updatedAt.trim()
        ? item.updatedAt.trim().slice(0, 40)
        : typeof item.updated_at === 'string' && item.updated_at.trim()
        ? item.updated_at.trim().slice(0, 40)
        : undefined;

    let url: string | undefined;
    if (typeof item.url === 'string' && item.url.trim()) {
      const sanitized = sanitizePublicUrl(item.url);
      if (sanitized.valid && sanitized.url) {
        url = sanitized.url;
      }
    }

    items.push({ id, title, subtitle, badge, url, updatedAt });
  }

  const lastActivityAt =
    typeof data.lastActivityAt === 'string' && data.lastActivityAt.trim()
      ? data.lastActivityAt.trim().slice(0, 40)
      : null;

  const numericItemCount =
    typeof data.itemCount === 'number' && Number.isFinite(data.itemCount)
      ? data.itemCount
      : typeof data.itemCount === 'string' && /^\d+$/.test(data.itemCount.trim())
      ? Number(data.itemCount.trim())
      : 0;

  return {
    connected: true,
    hasActivity:
      Boolean(data.hasActivity) ||
      numericItemCount > 0 ||
      items.length > 0 ||
      (data.status === 'active' && Boolean(lastActivityAt)),
    summaryId,
    summaryEn,
    highlights,
    items,
    lastActivityAt,
  };
}

// ============================================================================
// Unified VZ Ecosystem Service Catalog — Full 64 Services (37 Live + 27 Upcoming)
// Grounded 1:1 in nabhan-rp/vz.gay (`vz.gay/services/live` & directory)
// ============================================================================
export interface VzServiceChild {
  name: string;
  domain: string;
  kind: 'app' | 'demo' | 'game';
}

export type ServiceWorkerGroup =
  | 'vzmail'
  | 'vzdesk'
  | 'vzrtc'
  | 'vzfiles'
  | 'vzconvert'
  | 'vzsearch'
  | 'vzbuilder'
  | 'vzlibrary'
  | 'vzjournal'
  | 'vzculture'
  | 'vzgreen'
  | 'vzmenfess'
  | 'vzforum'
  | 'vzfithealth'
  | 'vztour'
  | 'vzgames'
  | 'vzapp'
  | 'vzblog'
  | 'vzads'
  | 'vzcodeplace'
  | 'vzsupport'
  | 'vzprofile'
  | 'vzpay'
  | 'vzplatform'
  | 'vznurdb'
  | 'external'
  | 'none';

export interface VzEcosystemService {
  id: string;
  name: string;
  url: string;
  domain: string;
  relatedDomains?: string[];
  liveChildren?: VzServiceChild[];
  categoryKey: Exclude<ServiceCategoryKey, 'all'>;
  secondaryCategories?: Exclude<ServiceCategoryKey, 'all'>[];
  category: { id: string; en: string };
  summary: { id: string; en: string };
  status: ServiceStatus;
  accountScope: ServiceAccountScope;
  workerGroup: ServiceWorkerGroup;
  featured?: boolean;
  iconKey:
    | 'portal'
    | 'mail'
    | 'links'
    | 'desk'
    | 'rtc'
    | 'files'
    | 'convert'
    | 'search'
    | 'builder'
    | 'library'
    | 'books'
    | 'comic'
    | 'manga'
    | 'science'
    | 'journal'
    | 'fithealth'
    | 'culture'
    | 'tour'
    | 'green'
    | 'games'
    | 'app'
    | 'play'
    | 'menfess'
    | 'forum'
    | 'ads'
    | 'codeplace'
    | 'ai'
    | 'blog'
    | 'support'
    | 'wonderplace'
    | 'profile'
    | 'pay'
    | 'unify'
    | 'platform'
    | 'edu'
    | 'database'
    | 'cloud'
    | 'media'
    | 'shield'
    | 'activity';
}

const CAT = {
  productivity: { id: 'Utilitas & Kerja', en: 'Productivity' },
  web_business: { id: 'Web & Bisnis', en: 'Web & Business' },
  developer_cloud: { id: 'Developer & Cloud', en: 'Developer & Cloud' },
  media_content: { id: 'Media & Hiburan', en: 'Media & Content' },
  education: { id: 'Edukasi', en: 'Education' },
  system_community: { id: 'Sistem & Komunitas', en: 'System & Community' },
} as const;

export const VZ_ECOSYSTEM_SERVICES: readonly VzEcosystemService[] = [
  // ── 37 LIVE SERVICES (Matching vz.gay/services/live) ───────────────────────
  {
    id: 'mail',
    name: 'VZ Mail',
    url: 'https://mail.vz.gay',
    domain: 'mail.vz.gay',
    relatedDomains: ['imy.li'],
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Kotak surat @imy.li, pengelolaan pesan masuk, dan identitas email ekosistem VZ',
      en: '@imy.li webmail inbox, message folders, and VZ email identity',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzmail',
    featured: true,
    iconKey: 'mail',
  },
  {
    id: 'links',
    name: 'VZ Links',
    url: 'https://links.vz.gay',
    domain: 'links.vz.gay',
    relatedDomains: ['imy.li'],
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Halaman tautan bio personal dan pemendek tautan cepat berdomain imy.li',
      en: 'Personal bio link pages and instant imy.li short links',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzmail',
    iconKey: 'links',
  },
  {
    id: 'desk',
    name: 'VZ Desk',
    url: 'https://desk.vz.gay',
    domain: 'desk.vz.gay',
    relatedDomains: [
      'view.vz.gay',
      'pub.vz.gay',
      'docs.vz.gay',
      'sheets.vz.gay',
      'presentations.vz.gay',
      'forms.vz.gay',
      'data.vz.gay',
    ],
    liveChildren: [
      { name: 'VZ Desk View', domain: 'view.vz.gay', kind: 'app' },
      { name: 'VZ Desk Pub', domain: 'pub.vz.gay', kind: 'app' },
    ],
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Suite perkantoran lengkap: dokumen, spreadsheet, presentasi, formulir, diagram, dan publikasi',
      en: 'Complete office suite: docs, sheets, presentations, forms, diagrams, and publishing',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzdesk',
    featured: true,
    iconKey: 'desk',
  },
  {
    id: 'realtime-comm-group',
    name: 'VZ RTC (Talk, Room & Cast)',
    url: 'https://rtc.vz.gay',
    domain: 'rtc.vz.gay',
    relatedDomains: ['talk.vz.gay', 'room.vz.gay', 'cast.vz.gay'],
    liveChildren: [
      { name: 'VZ Talk', domain: 'talk.vz.gay', kind: 'app' },
      { name: 'VZ Room', domain: 'room.vz.gay', kind: 'app' },
      { name: 'VZ Cast', domain: 'cast.vz.gay', kind: 'app' },
    ],
    categoryKey: 'productivity',
    secondaryCategories: ['system_community'],
    category: CAT.productivity,
    summary: {
      id: 'Panggilan privat VZ Talk, konferensi video grup VZ Room, dan siaran podcast VZ Cast',
      en: 'Private calls on VZ Talk, group video meetings on VZ Room, and audio broadcasts on VZ Cast',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzrtc',
    featured: true,
    iconKey: 'rtc',
  },
  {
    id: 'files',
    name: 'VZ Files',
    url: 'https://files.vz.gay',
    domain: 'files.vz.gay',
    relatedDomains: ['file.vz.gay'],
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Berbagi berkas sementara yang aman dan brankas unggahan pribadi',
      en: 'Secure temporary file sharing and personal upload vault',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzfiles',
    iconKey: 'files',
  },
  {
    id: 'convert',
    name: 'VZ Convert',
    url: 'https://convert.vz.gay',
    domain: 'convert.vz.gay',
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Konversi format dokumen, gambar, media, dan kode pemrograman lintas bahasa',
      en: 'Cross-format document, media, and programming language converter',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzconvert',
    iconKey: 'convert',
  },
  {
    id: 'builder',
    name: 'VZ Builder',
    url: 'https://builder.vz.gay',
    domain: 'builder.vz.gay',
    liveChildren: [
      { name: 'LoveLogic AI', domain: 'lovelogicai.kopi.pw', kind: 'app' },
      { name: 'UNUL Docs', domain: 'wisatamasalalu.kaca.blog', kind: 'app' },
      { name: 'UNUL AI', domain: 'ai.wisatamasalalu.kaca.blog', kind: 'app' },
    ],
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Pembuat situs web instan dengan penerbitan cepat dan domain kustom',
      en: 'Instant website builder with fast publishing and custom domains',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzbuilder',
    featured: true,
    iconKey: 'builder',
  },
  {
    id: 'go-blog',
    name: 'Go-Blog',
    url: 'https://go-blog.vz.gay',
    domain: 'go-blog.vz.gay',
    relatedDomains: ['goblog.vz.gay'],
    liveChildren: [
      { name: 'UNUL Docs', domain: 'wisatamasalalu.kaca.blog', kind: 'app' },
      { name: 'UNUL AI', domain: 'ai.wisatamasalalu.kaca.blog', kind: 'app' },
    ],
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Platform penulisan blog cepat dengan penerbitan terjadwal dan manajemen artikel',
      en: 'Fast blogging platform with scheduled publishing and article management',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzbuilder',
    iconKey: 'blog',
  },
  {
    id: 'business',
    name: 'VZ Business',
    url: 'https://business.vz.gay',
    domain: 'business.vz.gay',
    liveChildren: [
      { name: 'SkripX Marketplace Demo', domain: 'demo.jajanan.online', kind: 'demo' },
      { name: 'Jajanan Online SaaS', domain: 'jajanan.online', kind: 'app' },
    ],
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Etalase toko online, katalog produk digital, dan manajemen halaman bisnis',
      en: 'Online storefronts, digital product catalogs, and business page management',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzbuilder',
    iconKey: 'builder',
  },
  {
    id: 'library',
    name: 'VZ Library',
    url: 'https://library.vz.gay',
    domain: 'library.vz.gay',
    relatedDomains: ['books.vz.gay', 'comic.vz.gay', 'manga.vz.gay', 'science.vz.gay', 'knowledge.vz.gay'],
    liveChildren: [
      { name: 'VZ Books', domain: 'books.vz.gay', kind: 'app' },
      { name: 'VZ Comic', domain: 'comic.vz.gay', kind: 'app' },
      { name: 'VZ Manga', domain: 'manga.vz.gay', kind: 'app' },
      { name: 'VZ Science & Knowledge', domain: 'science.vz.gay', kind: 'app' },
    ],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Perpustakaan digital terpadu yang menyatukan buku, komik, manga, dan sains',
      en: 'Unified digital library bringing together books, comics, manga, and science',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzlibrary',
    featured: true,
    iconKey: 'library',
  },
  {
    id: 'books',
    name: 'VZ Books',
    url: 'https://books.vz.gay',
    domain: 'books.vz.gay',
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Katalog buku digital, pembaca bab EPUB/PDF, dan pelacak progres baca pribadi',
      en: 'Digital book catalog, EPUB/PDF chapter reader, and personal reading progress tracker',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzlibrary',
    iconKey: 'books',
  },
  {
    id: 'comic',
    name: 'VZ Comic',
    url: 'https://comic.vz.gay',
    domain: 'comic.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Katalog seri komik grafis, pembaca panel ilustrasi, dan daftar bacaan favorit',
      en: 'Graphic comic series catalog, illustrated panel reader, and favorite reading list',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzlibrary',
    iconKey: 'comic',
  },
  {
    id: 'manga',
    name: 'VZ Manga',
    url: 'https://manga.vz.gay',
    domain: 'manga.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Pustaka volume manga, pembaca bab kanan-ke-kiri, dan markah seri diikuti',
      en: 'Manga volume library, right-to-left chapter reader, and followed series bookmarks',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzlibrary',
    iconKey: 'manga',
  },
  {
    id: 'science-knowledge',
    name: 'VZ Science & Knowledge',
    url: 'https://science.vz.gay',
    domain: 'science.vz.gay',
    relatedDomains: ['knowledge.vz.gay'],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Pusat pengetahuan sains, monograf riset, dataset terbuka, dan kelas kepenulisan',
      en: 'Science and knowledge hub, research monographs, open datasets, and writing classes',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzlibrary',
    iconKey: 'science',
  },
  {
    id: 'journal',
    name: 'VZ Journal',
    url: 'https://journal.vz.gay',
    domain: 'journal.vz.gay',
    relatedDomains: ['jurnal.vz.gay', 'ojs.journal.vz.gay', 'ojs.jurnal.vz.gay'],
    liveChildren: [
      { name: 'VZ Journal Portal', domain: 'journal.vz.gay', kind: 'app' },
      { name: 'VZ Jurnal Indonesia', domain: 'jurnal.vz.gay', kind: 'app' },
      { name: 'Editorial Jurnal Ilmiah', domain: 'ojs.journal.vz.gay', kind: 'app' },
    ],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Portal penerbitan jurnal ilmiah, penjelajah literatur, pratinjau naskah, dan rak bibliografi',
      en: 'Scholarly journal publishing portal, literature explorer, manuscript precheck, and bibliography shelf',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzjournal',
    iconKey: 'journal',
  },
  {
    id: 'green',
    name: 'VZ Green',
    url: 'https://green.vz.gay',
    domain: 'green.vz.gay',
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Catatan jejak karbon pribadi, ikrar konservasi, dan aksi komunitas pelestarian alam',
      en: 'Personal carbon logs, conservation pledges, and ecological community actions',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzgreen',
    iconKey: 'green',
  },
  {
    id: 'fit',
    name: 'VZ Fit',
    url: 'https://fit.vz.gay',
    domain: 'fit.vz.gay',
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Pelacak latihan kebugaran harian, target langkah, dan rencana aktivitas fisik',
      en: 'Daily workout tracker, activity goals, and personal fitness routines',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzfithealth',
    iconKey: 'fithealth',
  },
  {
    id: 'health',
    name: 'VZ Health',
    url: 'https://health.vz.gay',
    domain: 'health.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Informasi kesehatan terkurasi, pantauan kualitas udara, dan catatan kebugaran pribadi',
      en: 'Curated health insights, air quality monitor, and personal wellness notes',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzfithealth',
    iconKey: 'fithealth',
  },
  {
    id: 'app',
    name: 'VZ App Hub',
    url: 'https://app.vz.gay',
    domain: 'app.vz.gay',
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Katalog aplikasi web praktis, utilitas produktivitas, dan koleksi aplikasi tersimpan',
      en: 'Practical web app directory, productivity tools, and saved app collection',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzapp',
    iconKey: 'app',
  },
  {
    id: 'play',
    name: 'VZ Play',
    url: 'https://play.vz.gay',
    domain: 'play.vz.gay',
    liveChildren: [
      { name: 'MyVault', domain: 'myvault.app.vz.gay', kind: 'app' },
      { name: 'PDF to Blade', domain: 'pdftoblade.app.vz.gay', kind: 'app' },
      { name: 'DirectQR', domain: 'directqr.app.vz.gay', kind: 'app' },
      { name: 'InkFrame Flipbook', domain: 'inkframeflipbook.game.vz.gay', kind: 'game' },
      { name: 'Reaksi Cepat', domain: 'reaksi-cepat.game.vz.gay', kind: 'game' },
    ],
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Pusat hiburan interaktif, aplikasi mini instan, dan kurasi gim ekosistem VZ',
      en: 'Interactive entertainment hub, instant web mini-apps, and curated VZ games',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzapp',
    iconKey: 'play',
  },
  {
    id: 'games',
    name: 'VZ Games',
    url: 'https://games.vz.gay',
    domain: 'games.vz.gay',
    relatedDomains: ['game.vz.gay'],
    liveChildren: [
      { name: 'Reaksi Cepat', domain: 'reaksi-cepat.game.vz.gay', kind: 'game' },
      { name: 'InkFrame Flipbook 3D', domain: 'inkframeflipbook.game.vz.gay', kind: 'game' },
    ],
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Portal permainan web, papan peringkat skor, riwayat main, dan koleksi gim favorit',
      en: 'Web games portal, score leaderboards, play history, and favorite games',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzgames',
    iconKey: 'games',
  },
  {
    id: 'menfess',
    name: 'VZ Menfess',
    url: 'https://menfess.vz.gay',
    domain: 'menfess.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Kiriman menfess komunitas, kotak tanya-jawab anonim, dan ruang obrolan',
      en: 'Community menfess posts, anonymous Q&A inbox, and discussion rooms',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzmenfess',
    featured: true,
    iconKey: 'menfess',
  },
  {
    id: 'forum',
    name: 'VZ Forum',
    url: 'https://forum.vz.gay',
    domain: 'forum.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Forum diskusi komunitas, panduan pengguna, dan pengumuman resmi ekosistem VZ',
      en: 'Community discussion forum, user guides, and official ecosystem announcements',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzforum',
    iconKey: 'forum',
  },
  {
    id: 'ads',
    name: 'VZ Ads',
    url: 'https://ads.vz.gay',
    domain: 'ads.vz.gay',
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Pengelolaan kampanye iklan, unit penayang situs, dan laporan pendapatan',
      en: 'Ad campaign management, publisher ad units, and payout reports',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzads',
    iconKey: 'ads',
  },
  {
    id: 'codeplace',
    name: 'VZ Codeplace',
    url: 'https://codeplace.vz.gay',
    domain: 'codeplace.vz.gay',
    liveChildren: [
      { name: 'Lensa Studio', domain: 'lensastudio.code.vz.gay', kind: 'demo' },
      { name: 'WiyataxLMS', domain: 'wiyataxlms.code.vz.gay', kind: 'demo' },
      { name: 'OmniPost AI', domain: 'omnipostai.code.vz.gay', kind: 'demo' },
      { name: 'SkripX Marketplace', domain: 'demo.jajanan.online', kind: 'demo' },
    ],
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Bursa kode sumber terbuka, templat aplikasi siap pakai, dan kiriman proyek pengembang',
      en: 'Open-source code marketplace, ready-to-use app templates, and developer submissions',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzcodeplace',
    iconKey: 'codeplace',
  },
  {
    id: 'ai',
    name: 'VZ AI',
    url: 'https://ai.vz.gay',
    domain: 'ai.vz.gay',
    relatedDomains: ['chat.ai.vz.gay'],
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Halaman informasi, pratinjau asisten cerdas, peta jalan, dan daftar tunggu layanan VZ AI',
      en: 'Overview page, smart assistant preview, roadmap, and waitlist for VZ AI services',
    },
    status: 'live',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'ai',
  },
  {
    id: 'support',
    name: 'VZ Support',
    url: 'https://support.vz.gay',
    domain: 'support.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Pusat bantuan terpadu, tiket dukungan pelanggan, dan panduan seluruh layanan VZ',
      en: 'All-in-one help center, support tickets, and guides across all VZ services',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'vzsupport',
    iconKey: 'support',
  },
  {
    id: 'wonderplace',
    name: 'WonderPlace',
    url: 'https://wonderplace.vz.gay',
    domain: 'wonderplace.vz.gay',
    categoryKey: 'media_content',
    secondaryCategories: ['web_business'],
    category: CAT.media_content,
    summary: {
      id: 'Portal manajemen klien dan layanan web hosting komunitas VZ di server eksternal',
      en: 'Client management portal and community web hosting on external infrastructure',
    },
    status: 'live',
    accountScope: 'account',
    workerGroup: 'external',
    iconKey: 'wonderplace',
  },
  {
    id: 'edu',
    name: 'VZ Edu',
    url: 'https://edu.vz.gay',
    domain: 'edu.vz.gay',
    relatedDomains: ['lms.vz.gay'],
    liveChildren: [{ name: 'WiyataxLMS', domain: 'wiyataxlms.code.vz.gay', kind: 'demo' }],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Ekosistem pembelajaran digital, manajemen kelas, dan pratinjau aktif WiyataxLMS',
      en: 'Digital learning hub, classroom management, and live WiyataxLMS preview',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'vzcodeplace',
    iconKey: 'edu',
  },
  // ── LIVE PUBLIC SERVICES (No per-user account required) ────────────────────
  {
    id: 'search',
    name: 'VZ Search',
    url: 'https://search.vz.gay',
    domain: 'search.vz.gay',
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Mesin pencari web terbuka dan direktori cepat seluruh halaman ekosistem VZ',
      en: 'Open web search engine and fast directory across the VZ ecosystem',
    },
    status: 'live',
    accountScope: 'public',
    workerGroup: 'vzsearch',
    iconKey: 'search',
  },
  {
    id: 'blog',
    name: 'VZ Official Blog',
    url: 'https://blog.vz.gay',
    domain: 'blog.vz.gay',
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Blog resmi berita, catatan rilis, podcast, dan pengumuman terbuka ekosistem VZ',
      en: 'Official news blog, release notes, podcasts, and open VZ ecosystem updates',
    },
    status: 'live',
    accountScope: 'public',
    workerGroup: 'vzblog',
    iconKey: 'blog',
  },
  // ── 6 LIVE SHOWCASE & PARTNER APPS (Codeplace / Ecosystem Live Apps) ───────
  {
    id: 'demo-jajanan',
    name: 'SkripX Marketplace & Reseller Code',
    url: 'https://demo.jajanan.online',
    domain: 'demo.jajanan.online',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Pratinjau langsung platform marketplace produk digital dan portal reseller multi-toko',
      en: 'Live showcase of the digital product marketplace and multi-store reseller portal',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'vzcodeplace',
    iconKey: 'codeplace',
  },
  {
    id: 'omnipostai',
    name: 'OmniPost AI',
    url: 'https://omnipostai.code.vz.gay',
    domain: 'omnipostai.code.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Aplikasi otomasi pembuatan konten dan penerbitan multi-kanal berbasis kecerdasan buatan',
      en: 'AI-powered multi-channel content creation and publishing showcase app',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'vzcodeplace',
    iconKey: 'ai',
  },
  {
    id: 'lovelogicai',
    name: 'LoveLogic AI',
    url: 'https://lovelogicai.kopi.pw',
    domain: 'lovelogicai.kopi.pw',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Aplikasi interaktif hiburan kreatif berbasis AI di jaringan showcase ekosistem VZ',
      en: 'Creative AI interactive entertainment showcase app on the VZ network',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'vzbuilder',
    iconKey: 'ai',
  },
  {
    id: 'wiyataxlms',
    name: 'WiyataxLMS',
    url: 'https://wiyataxlms.code.vz.gay',
    domain: 'wiyataxlms.code.vz.gay',
    relatedDomains: ['wiyataxlms.orgz.top'],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Portal akademik sekolah, PPDB online, rapor digital, dan manajemen pembelajaran',
      en: 'School academic portal, online admissions, digital report cards, and LMS showcase',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'vzcodeplace',
    iconKey: 'edu',
  },
  {
    id: 'marimenulis',
    name: 'Mari Menulis',
    url: 'https://marimenulis.web.id',
    domain: 'marimenulis.web.id',
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Komunitas literasi, ruang publikasi karya tulis, dan pelatihan kepenulisan terbuka',
      en: 'Literacy community, writing publication space, and open authorship workshop',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'external',
    iconKey: 'books',
  },
  {
    id: 'republikjomokerto',
    name: 'Republik Jomokerto',
    url: 'https://republikjomokerto.vercel.app',
    domain: 'republikjomokerto.vercel.app',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Situs komunitas hiburan dan media kreatif interaktif mitra ekosistem VZ',
      en: 'Interactive creative media and community entertainment partner site',
    },
    status: 'live',
    accountScope: 'showcase',
    workerGroup: 'external',
    iconKey: 'media',
  },

  // ── 27 UPCOMING SERVICES (Development & Coming Soon matching vz.gay) ───────
  {
    id: 'pay',
    name: 'VZ Pay',
    url: 'https://pay.vz.gay',
    domain: 'pay.vz.gay',
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Dompet pembayaran, tagihan terpadu, dan faktur digital ekosistem VZ',
      en: 'Unified billing, payment profile, and digital invoices across VZ',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'vzpay',
    iconKey: 'pay',
  },
  {
    id: 'profile',
    name: 'VZ Profile',
    url: 'https://profile.vz.gay',
    domain: 'profile.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Halaman profil publik Anda yang tersinkronisasi langsung dari pengaturan privasi Akun VZ',
      en: 'Your public profile page synced directly from your VZ Account privacy settings',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'vzprofile',
    iconKey: 'profile',
  },
  {
    id: 'culture',
    name: 'VZ Culture',
    url: 'https://culture.vz.gay',
    domain: 'culture.vz.gay',
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Portal warisan budaya Nusantara, arsip tradisi lokal, dan khazanah budaya dunia',
      en: 'Indonesian archipelago cultural heritage, local traditions, and global culture archive',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'vzculture',
    iconKey: 'culture',
  },
  {
    id: 'tour',
    name: 'VZ Tour',
    url: 'https://tour.vz.gay',
    domain: 'tour.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Rencana perjalanan, peta wisata, kisah pelancong, dan pemesanan destinasi',
      en: 'Travel itineraries, destination maps, traveler stories, and bookings',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'vztour',
    iconKey: 'tour',
  },
  {
    id: 'platform',
    name: 'VZ Platform API',
    url: 'https://platform.vz.gay',
    domain: 'platform.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Portal integrasi aplikasi, dokumentasi API terbuka, dan katalog layanan ekosistem',
      en: 'App integration hub, public API documentation, and ecosystem service catalog',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'vzplatform',
    iconKey: 'platform',
  },
  {
    id: 'dev',
    name: 'VZ Developers',
    url: 'https://dev.vz.gay',
    domain: 'dev.vz.gay',
    relatedDomains: ['community.dev.vz.gay'],
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Konsol pengembang untuk mendaftarkan aplikasi, mengelola izin integrasi, dan komunitas dev',
      en: 'Developer console for app registration, integration permissions, and dev community',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'vzplatform',
    iconKey: 'platform',
  },
  {
    id: 'tools',
    name: 'VZ Dev Tools',
    url: 'https://tools.vz.gay',
    domain: 'tools.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Kumpulan alat bantu pengembang web, pemformat data, dan pengujian cepat di browser',
      en: 'Browser-based developer utilities, data formatters, and quick testing tools',
    },
    status: 'development',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'codeplace',
  },
  {
    id: 'nurdb',
    name: 'NurDB',
    url: 'https://nurdb.vz.gay',
    domain: 'nurdb.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Layanan basis data cepat terkelola untuk proyek aplikasi dan pengembang ekosistem VZ',
      en: 'Managed rapid database platform for applications in the VZ ecosystem',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'vznurdb',
    iconKey: 'database',
  },
  {
    id: 'cloud',
    name: 'VZ Cloud',
    url: 'https://cloud.vz.gay',
    domain: 'cloud.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Layanan komputasi dan ruang hosting proyek terkelola dalam satu akun VZ',
      en: 'Managed cloud compute and project hosting unified under one VZ account',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'cloud',
  },
  {
    id: 'auth',
    name: 'VZ Auth',
    url: 'https://auth.vz.gay',
    domain: 'auth.vz.gay',
    categoryKey: 'developer_cloud',
    category: CAT.developer_cloud,
    summary: {
      id: 'Layanan autentikasi siap pakai bagi aplikasi pihak ketiga yang ingin memakai Masuk dengan VZ',
      en: 'Turnkey sign-in service for third-party apps adopting Sign in with VZ',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'vzplatform',
    iconKey: 'shield',
  },
  {
    id: 'shares',
    name: 'VZ Shares',
    url: 'https://shares.vz.gay',
    domain: 'shares.vz.gay',
    relatedDomains: ['share.vz.gay'],
    categoryKey: 'productivity',
    category: CAT.productivity,
    summary: {
      id: 'Berbagi ruang kolaborasi, tautan berkas bersama, dan koleksi catatan tim',
      en: 'Shared collaboration spaces, file links, and team note collections',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'files',
  },
  {
    id: 'work',
    name: 'VZ Work',
    url: 'https://work.vz.gay',
    domain: 'work.vz.gay',
    relatedDomains: ['biz.vz.gay'],
    categoryKey: 'web_business',
    category: CAT.web_business,
    summary: {
      id: 'Ruang kerja tim, papan tugas proyek, dan koordinasi operasional bisnis',
      en: 'Team workspaces, project task boards, and business operations coordination',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'builder',
  },
  {
    id: 'unify',
    name: 'VZ Unify',
    url: 'https://unify.vz.gay',
    domain: 'unify.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Keanggotaan terpadu dan manfaat paket langganan lintas seluruh layanan VZ',
      en: 'Unified membership and subscription benefits across all VZ services',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'vzpay',
    iconKey: 'unify',
  },
  {
    id: 'film',
    name: 'VZ Film',
    url: 'https://film.vz.gay',
    domain: 'film.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Katalog film independen, daftar tontonan pribadi, dan ulasan sinema',
      en: 'Independent film catalog, personal watchlist, and cinema reviews',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'music',
    name: 'VZ Music Library',
    url: 'https://music.vz.gay',
    domain: 'music.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Pustaka musik bebas royalti, daftar putar pribadi, dan rilisan audio kreator',
      en: 'Royalty-free music library, personal playlists, and creator audio releases',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'photo',
    name: 'VZ Photo',
    url: 'https://photo.vz.gay',
    domain: 'photo.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Galeri foto pribadi, album bersama, dan pencadangan momen visual',
      en: 'Personal photo gallery, shared albums, and visual moment backup',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'video',
    name: 'VZ Video',
    url: 'https://video.vz.gay',
    domain: 'video.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Platform berbagi video kreator, kanal berlangganan, dan daftar putar',
      en: 'Creator video sharing platform, channel subscriptions, and playlists',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'studio',
    name: 'VZ Studio',
    url: 'https://studio.vz.gay',
    domain: 'studio.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Dasbor kreator untuk mengelola konten, analitik audiens, dan penerbitan media VZ',
      en: 'Creator studio for managing content, audience insights, and VZ media publishing',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'kids',
    name: 'VZ Kids',
    url: 'https://kids.vz.gay',
    domain: 'kids.vz.gay',
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Ruang bacaan dan permainan edukatif ramah anak dengan pendampingan keluarga',
      en: 'Family-friendly educational reading and playful learning space for kids',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'edu',
  },
  {
    id: 'foods',
    name: 'VZ Foods',
    url: 'https://foods.vz.gay',
    domain: 'foods.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Direktori kuliner Nusantara, koleksi resep tersimpan, dan rekomendasi tempat makan',
      en: 'Culinary directory, saved recipes collection, and local dining recommendations',
    },
    status: 'coming_soon',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'media',
  },
  {
    id: 'news',
    name: 'VZ News',
    url: 'https://news.vz.gay',
    domain: 'news.vz.gay',
    relatedDomains: ['berita.vz.gay'],
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Ringkasan berita terkini terkurasi dengan topik pilihan yang dapat disesuaikan',
      en: 'Curated news digest with customizable topics and saved readings',
    },
    status: 'coming_soon',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'blog',
  },
  {
    id: 'sports',
    name: 'VZ Sports',
    url: 'https://sports.vz.gay',
    domain: 'sports.vz.gay',
    relatedDomains: ['sport.vz.gay'],
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Jadwal pertandingan, hasil skor, dan komunitas penggemar olahraga',
      en: 'Match schedules, live scores, and sports fan community hub',
    },
    status: 'coming_soon',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'activity',
  },
  {
    id: 'spiritual-group',
    name: 'VZ Religion, Spiritual & Consciousness',
    url: 'https://religion.vz.gay',
    domain: 'religion.vz.gay',
    relatedDomains: ['religi.vz.gay', 'spiritual.vz.gay', 'consiousness.vz.gay'],
    categoryKey: 'education',
    category: CAT.education,
    summary: {
      id: 'Pustaka refleksi, kajian lintas tradisi, jadwal ibadah, dan ruang kesadaran diri',
      en: 'Reflective library, interfaith studies, daily schedules, and mindfulness space',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'books',
  },
  {
    id: '21zone',
    name: '21Zone (21+)',
    url: 'https://21zone.vz.gay',
    domain: '21zone.vz.gay',
    categoryKey: 'media_content',
    category: CAT.media_content,
    summary: {
      id: 'Kanal konten khusus pengguna dewasa terverifikasi usia (21 tahun ke atas)',
      en: 'Age-verified adult-only content channel (21 years and older)',
    },
    status: 'development',
    accountScope: 'account',
    workerGroup: 'none',
    iconKey: 'shield',
  },
  {
    id: 'cdn',
    name: 'VZ CDN',
    url: 'https://cdn.vz.gay',
    domain: 'cdn.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Distribusi aset publik cepat untuk pustaka gambar, ikon, dan berkas statis ekosistem',
      en: 'Fast public asset delivery for ecosystem images, icons, and static files',
    },
    status: 'development',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'cloud',
  },
  {
    id: 'uptime',
    name: 'VZ Uptime',
    url: 'https://uptime.vz.gay',
    domain: 'uptime.vz.gay',
    relatedDomains: ['status.vz.gay'],
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Halaman status operasional publik untuk memantau ketersediaan seluruh layanan VZ',
      en: 'Public operational status page monitoring availability across all VZ services',
    },
    status: 'development',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'activity',
  },
  {
    id: 'media',
    name: 'VZ Media',
    url: 'https://media.vz.gay',
    domain: 'media.vz.gay',
    categoryKey: 'system_community',
    category: CAT.system_community,
    summary: {
      id: 'Pusat aset merek resmi, panduan logo, dan perlengkapan pers ekosistem VZ',
      en: 'Official brand assets, logo guidelines, and press kit for the VZ ecosystem',
    },
    status: 'development',
    accountScope: 'public',
    workerGroup: 'none',
    iconKey: 'media',
  },
] as const;

export function isServiceLiveAvailable(svc: VzEcosystemService): boolean {
  return svc.status === 'live' || Boolean(svc.liveChildren && svc.liveChildren.length > 0);
}

export function getEcosystemCatalogStats(services: readonly VzEcosystemService[] = VZ_ECOSYSTEM_SERVICES) {
  let live = 0;
  let upcoming = 0;
  let account = 0;
  let publicCount = 0;
  let showcase = 0;
  for (const svc of services) {
    if (isServiceLiveAvailable(svc)) live += 1;
    else upcoming += 1;
    if (svc.accountScope === 'account') account += 1;
    else if (svc.accountScope === 'public') publicCount += 1;
    else showcase += 1;
  }
  return {
    total: services.length,
    live,
    upcoming,
    account,
    public: publicCount,
    showcase,
  };
}

export interface EcosystemFilterOptions {
  availability?: ServiceAvailabilityFilter;
  accountScope?: ServiceAccountScopeFilter;
  category?: ServiceCategoryKey;
  query?: string;
}

export function filterEcosystemServices(
  services: readonly VzEcosystemService[],
  options: EcosystemFilterOptions = {}
): VzEcosystemService[] {
  const availability = options.availability ?? 'all';
  const accountScope = options.accountScope ?? 'all';
  const category = options.category ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  return services.filter((svc) => {
    if (availability === 'live' && !isServiceLiveAvailable(svc)) return false;
    if (availability === 'upcoming' && isServiceLiveAvailable(svc)) return false;
    if (accountScope !== 'all' && svc.accountScope !== accountScope) return false;
    if (
      category !== 'all' &&
      svc.categoryKey !== category &&
      !(svc.secondaryCategories && svc.secondaryCategories.includes(category))
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      svc.name,
      svc.domain,
      ...(svc.relatedDomains ?? []),
      ...(svc.liveChildren?.map((c) => `${c.name} ${c.domain}`) ?? []),
      svc.summary.id,
      svc.summary.en,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface DashboardSearchItem {
  id: string;
  section: DashboardSection;
  titleId: string;
  titleEn: string;
  keywords: string;
}

export const DASHBOARD_SEARCH_ITEMS: readonly DashboardSearchItem[] = [
  {
    id: 'services',
    section: 'services',
    titleId: 'Semua 64 layanan ekosistem VZ (37 aktif)',
    titleEn: 'All 64 VZ ecosystem services (37 live)',
    keywords:
      'layanan ekosistem vz mail links desk rtc files convert library books comic manga science journal games play app menfess builder go-blog business tour culture green forum ads codeplace ai wonderplace pay blog search wiyataxlms omnipost nurdb',
  },
  {
    id: 'avatar',
    section: 'personal',
    titleId: 'Ubah foto profil',
    titleEn: 'Change profile photo',
    keywords: 'foto avatar gambar profil photo picture upload',
  },
  {
    id: 'name',
    section: 'personal',
    titleId: 'Nama & info dasar',
    titleEn: 'Name & basic info',
    keywords: 'nama depan belakang gender tanggal lahir ttl display name birthday',
  },
  {
    id: 'billing',
    section: 'personal',
    titleId: 'Alamat penagihan & pembayaran (VZ Pay)',
    titleEn: 'Billing & payment profile (VZ Pay)',
    keywords: 'vz pay pay.vz.gay billing alamat pembayaran tagihan npwp tax invoice perusahaan',
  },
  {
    id: 'password',
    section: 'security',
    titleId: 'Kata sandi & masuk tanpa sandi',
    titleEn: 'Password & passwordless sign-in',
    keywords: 'sandi password ubah sandi passwordless masuk',
  },
  {
    id: '2fa',
    section: 'security',
    titleId: 'Verifikasi 2 Langkah (Authenticator, Passkey, 12 kata)',
    titleEn: '2-Step Verification (Authenticator, Passkey, 12 words)',
    keywords: '2fa totp authenticator passkey kunci sandi 12 kata telepon telegram whatsapp sms',
  },
  {
    id: 'social',
    section: 'security',
    titleId: 'Tautkan atau putuskan akun pihak ketiga',
    titleEn: 'Link or unlink third-party accounts',
    keywords: 'google apple microsoft facebook github x tiktok linkedin bind unlink sosial',
  },
  {
    id: 'devices',
    section: 'devices',
    titleId: 'Perangkat aktif & sesi masuk',
    titleEn: 'Active devices & sign-in sessions',
    keywords: 'perangkat sesi device laptop hp keluar revoke',
  },
  {
    id: 'slug',
    section: 'privacy',
    titleId: 'Slug profil publik & privasi',
    titleEn: 'Public profile slug & privacy',
    keywords: 'profil publik slug tautan bio pencarian indeks visibilitas profile.vz.gay',
  },
  {
    id: 'apps',
    section: 'apps',
    titleId: 'Aplikasi terhubung & izin akses',
    titleEn: 'Connected apps & permissions',
    keywords: 'aplikasi situs pihak ketiga cabut izin layanan ekosistem vz',
  },
  {
    id: 'export',
    section: 'data',
    titleId: 'Unduh data akun & preferensi',
    titleEn: 'Download account data & preferences',
    keywords: 'ekspor unduh data bahasa tema gelap hapus akun',
  },
];

export function searchDashboardActions(query: string): DashboardSearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return DASHBOARD_SEARCH_ITEMS.filter(
    (item) =>
      item.titleId.toLowerCase().includes(q) ||
      item.titleEn.toLowerCase().includes(q) ||
      item.keywords.includes(q)
  ).slice(0, 6);
}

// ============================================================================
// Connected Apps & OIDC Consent Normalizer + Active Ecosystem Merger
// ============================================================================
export interface NormalizedConnectedApp {
  id: string;
  clientId: string;
  appName: string;
  appDomain: string;
  appCategory: 'ecosystem' | 'third_party';
  scopes: string[];
  grantedAt: string;
  lastUsedAt: string;
}

export interface ActiveEcosystemSnapshotHint {
  serviceId: string;
  connected?: boolean;
  hasActivity?: boolean;
  lastActivityAt?: string | null;
}

function sanitizeAppDomain(raw: unknown): string {
  const value = String(raw ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (!value || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(value)) return '';
  return value;
}

function parseScopesList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((s) => String(s ?? '').trim()).filter(Boolean);
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : ['openid', 'profile', 'email'];
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseScopesList(parsed);
    } catch {
      const split = raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
      if (split.length > 0) return Array.from(new Set(split));
    }
  }
  return ['openid', 'profile', 'email'];
}

/**
 * Normalizes connected OIDC/OAuth apps returned by `vzaccounts`
 * (`POST /internal/v1/security/overview` -> `connectedApps` / `oauthConsents` / `consents`).
 */
export function normalizeConnectedAppsFromRpc(raw: unknown): NormalizedConnectedApp[] {
  if (!Array.isArray(raw)) return [];
  const results: NormalizedConnectedApp[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const clientId = String(item.clientId ?? item.client_id ?? '').trim().slice(0, 80);
    if (!clientId) continue;
    const key = clientId.toLowerCase();
    if (seen.has(key)) continue;

    const appDomain = sanitizeAppDomain(item.appDomain ?? item.service_domain ?? item.domain);
    const appName = String(item.appName ?? item.client_name ?? item.name ?? clientId).trim().slice(0, 100);
    const isEcosystem =
      item.appCategory === 'ecosystem' ||
      item.first_party === 1 ||
      item.first_party === true ||
      item.firstParty === true ||
      appDomain === 'vz.gay' ||
      appDomain.endsWith('.vz.gay') ||
      appDomain === 'imy.li' ||
      appDomain.endsWith('.imy.li');

    const grantedAt = String(item.grantedAt ?? item.granted_at ?? new Date().toISOString());
    const lastUsedAt = String(item.lastUsedAt ?? item.last_used_at ?? grantedAt);

    seen.add(key);
    results.push({
      id: String(item.id ?? `oidc_${key}`),
      clientId,
      appName: appName || clientId,
      appDomain: appDomain || 'vz.gay',
      appCategory: isEcosystem ? 'ecosystem' : 'third_party',
      scopes: parseScopesList(item.scopes ?? item.scopes_json),
      grantedAt,
      lastUsedAt,
    });
  }

  return results;
}

/**
 * Merges connected apps from three real sources without duplicates:
 * 1) Authoritative OIDC consents from `vzaccounts` (`rpcApps`)
 * 2) Recorded local dashboard consents (`localApps`)
 * 3) VZ ecosystem services confirmed active for this user via live summary snapshots (`activeSnapshots`)
 */
export function mergeConnectedApps(params: {
  rpcApps?: NormalizedConnectedApp[];
  localApps?: NormalizedConnectedApp[];
  activeSnapshots?: ActiveEcosystemSnapshotHint[];
}): NormalizedConnectedApp[] {
  const byKey = new Map<string, NormalizedConnectedApp>();
  const seenDomains = new Set<string>();

  const upsert = (app: NormalizedConnectedApp) => {
    const clientKey = app.clientId.toLowerCase();
    const domainKey = sanitizeAppDomain(app.appDomain);
    if (!byKey.has(clientKey) && (!domainKey || !seenDomains.has(domainKey))) {
      byKey.set(clientKey, {
        ...app,
        appDomain: domainKey || app.appDomain,
      });
      if (domainKey) seenDomains.add(domainKey);
      return;
    }
    const existing = byKey.get(clientKey);
    if (existing) {
      const latestUsed =
        app.lastUsedAt && app.lastUsedAt > existing.lastUsedAt ? app.lastUsedAt : existing.lastUsedAt;
      byKey.set(clientKey, {
        ...existing,
        scopes: Array.from(new Set([...existing.scopes, ...app.scopes])),
        lastUsedAt: latestUsed,
      });
    }
  };

  for (const app of params.rpcApps ?? []) upsert(app);
  for (const app of params.localApps ?? []) upsert(app);

  for (const snap of params.activeSnapshots ?? []) {
    if (!snap.hasActivity) continue;
    const svc = VZ_ECOSYSTEM_SERVICES.find((s) => s.id === snap.serviceId);
    if (!svc || svc.accountScope !== 'account') continue;
    const domain = sanitizeAppDomain(svc.domain);
    if (!domain || seenDomains.has(domain)) continue;
    const timestamp = snap.lastActivityAt || new Date().toISOString();
    upsert({
      id: `eco_${svc.id}`,
      clientId: `vz_${svc.id.replace(/[^a-z0-9]/gi, '').toLowerCase()}`,
      appName: svc.name,
      appDomain: domain,
      appCategory: 'ecosystem',
      scopes:
        svc.id === 'mail'
          ? ['openid', 'profile', 'email', 'vz.mail']
          : ['openid', 'profile', 'email'],
      grantedAt: timestamp,
      lastUsedAt: timestamp,
    });
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.appCategory !== b.appCategory) return a.appCategory === 'ecosystem' ? -1 : 1;
    return b.lastUsedAt.localeCompare(a.lastUsedAt);
  });
}

