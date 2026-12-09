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
  | 'personal'
  | 'security'
  | 'devices'
  | 'privacy'
  | 'apps'
  | 'data';

export type ProfileVisibility = 'public' | 'unlisted' | 'private';
export type BirthdayDisplayMode = 'hidden' | 'day_month' | 'full';
export type ThemePreference = 'light' | 'dark' | 'system';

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

/**
 * Enforces tombstone anti-reuse rules matching vzrtc (`cast_links`) and vzmenfess:
 * - Active slug taken by another user -> blocked (`SLUG_TAKEN`)
 * - Retired tombstone slug -> permanently blocked for everyone else (`SLUG_RETIRED`),
 *   and also blocked from arbitrary re-registration to guarantee zero impersonation.
 */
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
  whoisPrivacyDefault: boolean;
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
  const whoisPrivacyDefault = Boolean(input.whoisPrivacyDefault ?? true);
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
      whoisPrivacyDefault,
      autoRenewDefault,
    },
  };
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export type ValidAvatarMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif';

/**
 * Validates avatar bytes strictly via file magic headers to block SVG/HTML XSS uploads.
 */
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

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, mime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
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

  // AVIF: ....ftypavif or ....ftypavis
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

/**
 * Ensures the user never locks themselves out when unlinking a social login provider.
 */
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

export interface VzEcosystemService {
  id: string;
  name: string;
  url: string;
  domain: string;
  category: { id: string; en: string };
  summary: { id: string; en: string };
}

export const VZ_ECOSYSTEM_SERVICES: readonly VzEcosystemService[] = [
  {
    id: 'vzportal',
    name: 'VZ Portal',
    url: 'https://www.vz.gay',
    domain: 'www.vz.gay',
    category: { id: 'Direktori', en: 'Directory' },
    summary: { id: 'Portal utama seluruh layanan VZ', en: 'Main directory for all VZ services' },
  },
  {
    id: 'vzmail',
    name: 'VZ Mail & Links',
    url: 'https://mail.vz.gay',
    domain: 'mail.vz.gay',
    category: { id: 'Komunikasi', en: 'Communication' },
    summary: { id: 'Kotak surat @imy.li & tautan bio', en: '@imy.li webmail & bio links' },
  },
  {
    id: 'vzprofile',
    name: 'VZ Profile',
    url: 'https://profile.vz.gay',
    domain: 'profile.vz.gay',
    category: { id: 'Identitas', en: 'Identity' },
    summary: { id: 'Halaman profil publik Anda', en: 'Your public profile page' },
  },
  {
    id: 'vzmenfess',
    name: 'VZ Menfess',
    url: 'https://menfess.vz.gay',
    domain: 'menfess.vz.gay',
    category: { id: 'Komunitas', en: 'Community' },
    summary: { id: 'Pesan anonim & kotak tanya-jawab', en: 'Anonymous messages & Q&A inbox' },
  },
  {
    id: 'vzrtc',
    name: 'VZ RTC',
    url: 'https://rtc.vz.gay',
    domain: 'rtc.vz.gay',
    category: { id: 'Komunikasi', en: 'Communication' },
    summary: { id: 'Panggilan Talk, Room & Cast', en: 'Talk calls, Room & Cast live' },
  },
  {
    id: 'vzdesk',
    name: 'VZ Desk',
    url: 'https://desk.vz.gay',
    domain: 'desk.vz.gay',
    category: { id: 'Produktivitas', en: 'Productivity' },
    summary: { id: 'Dokumen & ruang kerja bersama', en: 'Documents & collaborative office' },
  },
  {
    id: 'vzforum',
    name: 'VZ Forum',
    url: 'https://forum.vz.gay',
    domain: 'forum.vz.gay',
    category: { id: 'Komunitas', en: 'Community' },
    summary: { id: 'Diskusi komunitas & panduan', en: 'Community discussions & guides' },
  },
  {
    id: 'vzsupport',
    name: 'VZ Support',
    url: 'https://support.vz.gay',
    domain: 'support.vz.gay',
    category: { id: 'Bantuan', en: 'Support' },
    summary: { id: 'Pusat bantuan & tiket dukungan', en: 'Help center & support tickets' },
  },
] as const;

export interface DashboardSearchItem {
  id: string;
  section: DashboardSection;
  titleId: string;
  titleEn: string;
  keywords: string;
}

export const DASHBOARD_SEARCH_ITEMS: readonly DashboardSearchItem[] = [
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
    titleId: 'Alamat penagihan & registrar domain',
    titleEn: 'Billing address & domain registrar',
    keywords: 'whmcs billing alamat domain registrar npwp tax invoice perusahaan',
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
