import type { AccountType, GenderOption, PhoneChannel, TwoFactorMethodType } from './authCore';
import type {
  BillingProfileInput,
  BirthdayDisplayMode,
  ProfileVisibility,
  SlugTombstoneRecord,
  SocialProvider,
  ThemePreference,
} from './dashboardCore';
import type { Locale } from './i18n';

export interface LinkedSocialAccount {
  provider: SocialProvider;
  email: string;
  linkedAt: string;
}

export interface PasskeyRecord {
  id: string;
  label: string;
  createdAt: string;
}

export interface DeviceSessionRecord {
  id: string;
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  browserOs: string;
  locationLabel: string;
  ipMasked: string;
  isCurrent: boolean;
  lastActiveAt: string;
  createdAt: string;
}

export interface ConnectedAppRecord {
  id: string;
  clientId: string;
  appName: string;
  appDomain: string;
  appCategory: 'ecosystem' | 'third_party';
  scopes: string[];
  grantedAt: string;
  lastUsedAt: string;
}

export interface ActivityLogRecord {
  id: string;
  actionType: string;
  summaryId: string;
  summaryEn: string;
  deviceLabel: string;
  locationLabel: string;
  createdAt: string;
}

export interface PublicProfileData {
  publicSlug: string;
  visibility: ProfileVisibility;
  allowSearchIndexing: boolean;
  allowVerifiedPublicDirectory: boolean;
  headline: string;
  bio: string;
  location: string;
  websiteUrl: string;
  showAvatar: boolean;
  showBio: boolean;
  showSocialLinks: boolean;
  showEcosystemBadges: boolean;
  showVzMail: boolean;
  showBirthdayMode: BirthdayDisplayMode;
  socialLinks: Array<{ platform: string; label: string; url: string }>;
  retiredSlugs: SlugTombstoneRecord[];
}

export interface DashboardUser {
  id: string;
  username: string;
  vzMail: string;
  vzMailActivated: boolean;
  vzMailActivatedAt: string | null;
  primaryEmail: string;
  primaryEmailVerified: boolean;
  displayName: string;
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  birthPlace: string;
  birthDate: string;
  gender: GenderOption;
  customGender: string;
  accountType: AccountType;
  avatarUrl: string | null;
  oneTimeUsernameEligible: boolean;
  oneTimeUsernameClaimedAt: string | null;
  preferredLocale: Locale;
  preferredTheme: ThemePreference;
  emailPreferences: {
    promo: boolean;
    news: boolean;
  };
  deactivationRequestedAt: string | null;
  // Security fields synced with accounts.vz.gay
  passwordEnabled: boolean;
  recoveryEmail: string | null;
  recoveryEmailVerified: boolean;
  phoneNumber: string | null;
  phoneChannel: PhoneChannel;
  phoneVerified: boolean;
  totpEnabled: boolean;
  recoveryPhraseEnabled: boolean;
  passkeys: PasskeyRecord[];
  enabled2faMethods: TwoFactorMethodType[];
  socialProviders: LinkedSocialAccount[];
  // Extended dashboard data
  billing: BillingProfileInput;
  publicProfile: PublicProfileData;
  devices: DeviceSessionRecord[];
  connectedApps: ConnectedAppRecord[];
  activityLogs: ActivityLogRecord[];
  createdAt: string;
}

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

export interface ServiceUserSnapshot {
  serviceId: string;
  connected: boolean;
  hasActivity: boolean;
  summaryId: string;
  summaryEn: string;
  highlights: ServiceUserHighlight[];
  items?: ServiceUserItem[];
  lastActivityAt: string | null;
}

export interface EcosystemOverviewResponse {
  ok: boolean;
  refreshedAt: string;
  snapshots: ServiceUserSnapshot[];
}

export interface DashboardSessionResponse {
  authenticated: boolean;
  previewMode?: boolean;
  accountsUrl?: string;
  oidcClientId?: string;
  user: DashboardUser | null;
}

export interface SocialConfigResponse {
  ok: boolean;
  accountsUrl: string;
  previewMode?: boolean;
  providers: Record<string, boolean>;
}

// Keep session Bearer token strictly in JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  inMemoryToken = token;
}

export function clearSessionToken(): void {
  inMemoryToken = null;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: Record<string, unknown>;
  } = {}
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'VZDashboard',
  };
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const resp = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  return { ok: resp.ok, status: resp.status, data };
}

export async function uploadAvatarBinary(file: File): Promise<{
  ok: boolean;
  status: number;
  data: { ok?: boolean; avatarUrl?: string; user?: DashboardUser; error?: string };
}> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'VZDashboard',
    'Content-Type': file.type || 'application/octet-stream',
  };
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  const buffer = await file.arrayBuffer();
  const resp = await fetch('/api/dashboard/avatar', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: buffer,
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    avatarUrl?: string;
    user?: DashboardUser;
    error?: string;
  };
  return { ok: resp.ok, status: resp.status, data };
}

const ERROR_MESSAGES: Record<Locale, Record<string, string>> = {
  id: {
    UNAUTHORIZED: 'Sesi Anda telah berakhir. Silakan masuk kembali dengan Akun VZ.',
    FIRST_NAME_REQUIRED: 'Nama depan wajib diisi.',
    INVALID_DATE: 'Masukkan tanggal lahir yang valid.',
    FUTURE_DATE: 'Tanggal lahir tidak boleh di masa depan.',
    TOO_YOUNG: 'Usia minimum untuk Akun VZ adalah 13 tahun.',
    TOO_OLD: 'Periksa kembali tahun lahir Anda.',
    EMPTY: 'Nama atau slug tidak boleh kosong.',
    TOO_SHORT: 'Minimal 3 karakter.',
    TOO_LONG: 'Maksimal 32 karakter.',
    INVALID_CHARS: 'Gunakan hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.',
    EDGE_SEPARATOR: 'Tidak boleh diawali atau diakhiri tanda baca.',
    CONSECUTIVE_SEPARATOR: 'Hindari dua tanda baca berurutan.',
    RESERVED: 'Nama pengguna atau slug ini tidak tersedia atau dicadangkan oleh sistem.',
    SLUG_TAKEN: 'Slug profil publik ini sudah dipakai pengguna lain.',
    SLUG_RETIRED: 'Nama atau slug ini pernah digunakan sebelumnya dan dikunci permanen untuk mencegah penyalahgunaan.',
    USERNAME_RETIRED: 'Nama pengguna ini pernah digunakan sebelumnya dan dikunci permanen agar tidak dipakai ulang.',
    TAKEN: 'Nama pengguna ini sudah digunakan akun lain.',
    USERNAME_TAKEN: 'Nama pengguna ini sudah digunakan.',
    INVALID_USERNAME: 'Format nama pengguna tidak valid.',
    NOT_ELIGIBLE: 'Hak penggantian nama pengguna 1× sudah digunakan atau tidak tersedia untuk akun ini.',
    USERNAME_CLAIM_NOT_ELIGIBLE: 'Penggantian nama pengguna 1× sudah digunakan atau tidak tersedia untuk akun ini.',
    VZMAIL_CONSENT_REQUIRED: 'Centang persetujuan Persyaratan Layanan dan Kebijakan Privasi sebelum mengaktifkan VZ Mail.',
    ACCOUNTS_SYNC_UNAVAILABLE: 'Layanan identitas utama sedang tidak dapat dijangkau. Coba lagi sebentar.',
    INVALID_URL: 'Masukkan alamat situs web yang valid (diawali https://).',
    BILLING_ADDRESS_REQUIRED: 'Alamat baris 1 minimal 5 karakter.',
    BILLING_CITY_REQUIRED: 'Kota atau kabupaten wajib diisi.',
    BILLING_STATE_REQUIRED: 'Provinsi atau wilayah wajib diisi.',
    BILLING_POSTAL_INVALID: 'Kode pos tidak valid.',
    BILLING_COUNTRY_INVALID: 'Pilih negara yang valid.',
    INVALID_PHONE: 'Masukkan nomor telepon yang valid (contoh: 08123456789).',
    INVALID_EMAIL: 'Masukkan alamat email yang valid.',
    AVATAR_EMPTY: 'File gambar kosong.',
    AVATAR_TOO_LARGE: 'Ukuran foto maksimal 2 MB.',
    AVATAR_UNSUPPORTED_FORMAT: 'Format foto harus PNG, JPG, WebP, atau AVIF.',
    WEAK_PASSWORD: 'Kata sandi baru minimal 8 karakter dan mengandung huruf serta angka.',
    INVALID_CURRENT_PASSWORD: 'Kata sandi saat ini tidak sesuai.',
    INVALID_CODE: 'Kode verifikasi tidak valid. Periksa kembali dan coba lagi.',
    SETUP_EXPIRED: 'Sesi pengaturan kedaluwarsa. Silakan ulangi proses pengaturan.',
    NEED_ALTERNATIVE_SIGNIN: 'Pastikan email terverifikasi atau kunci sandi aktif sebelum menonaktifkan sandi.',
    CANNOT_UNLINK_LAST_SIGNIN: 'Tidak dapat memutuskan satu-satunya metode masuk yang aktif.',
    PROVIDER_NOT_CONFIGURED: 'Penyedia login pihak ketiga ini belum diaktifkan di accounts.vz.gay.',
    SOCIAL_UNLINK_NOT_SUPPORTED: 'Pemutusan tautan akun pihak ketiga belum diaktifkan di layanan identitas utama.',
    CANNOT_REVOKE_CURRENT_SESSION: 'Gunakan tombol Keluar di menu profil untuk mengakhiri sesi saat ini.',
    CONFIRMATION_MISMATCH: 'Ketik nama pengguna Anda secara persis untuk mengonfirmasi.',
    EMAIL_SERVICE_UNAVAILABLE: 'Layanan pengiriman email notifikasi belum aktif pada lingkungan ini.',
    EMAIL_RATE_LIMITED: 'Batas pengiriman email uji coba tercapai. Coba lagi dalam 10 menit.',
    EMAIL_SEND_FAILED: 'Email notifikasi gagal dikirim. Silakan coba lagi sebentar.',
    EMAIL_UNSUBSCRIBED: 'Penerima telah menonaktifkan langganan kanal email ini.',
    ATTACHMENT_TYPE_NOT_ALLOWED: 'Tipe berkas lampiran tidak diizinkan (gunakan PDF, PNG, JPG, TXT, atau CSV).',
    ATTACHMENT_TOO_LARGE: 'Total ukuran lampiran melebihi batas maksimum 3,5 MB.',
    TOO_MANY_ATTACHMENTS: 'Jumlah lampiran melebihi batas maksimum 3 berkas per email.',
    INVALID_ATTACHMENT_CONTENT: 'Isi berkas lampiran tidak valid.',
    DEFAULT: 'Terjadi kendala saat menyimpan perubahan. Silakan coba lagi.',
  },
  en: {
    UNAUTHORIZED: 'Your session has expired. Please sign in again with your VZ Account.',
    FIRST_NAME_REQUIRED: 'First name is required.',
    INVALID_DATE: 'Enter a valid date of birth.',
    FUTURE_DATE: 'Date of birth cannot be in the future.',
    TOO_YOUNG: 'Minimum age for a VZ Account is 13 years old.',
    TOO_OLD: 'Please check your birth year.',
    EMPTY: 'This field cannot be empty.',
    TOO_SHORT: 'Must be at least 3 characters.',
    TOO_LONG: 'Must be 32 characters or fewer.',
    INVALID_CHARS: 'Use only lowercase letters, numbers, dots, underscores, or hyphens.',
    EDGE_SEPARATOR: 'Cannot start or end with punctuation.',
    CONSECUTIVE_SEPARATOR: 'Avoid consecutive punctuation characters.',
    RESERVED: 'This username or slug is unavailable or reserved by the system.',
    SLUG_TAKEN: 'This public profile slug is already taken.',
    SLUG_RETIRED: 'This name or slug was previously used and is permanently locked against reuse.',
    USERNAME_RETIRED: 'This username was previously used and is permanently locked against reuse.',
    TAKEN: 'This username is already taken by another account.',
    USERNAME_TAKEN: 'This username is already taken.',
    INVALID_USERNAME: 'Enter a valid username format.',
    NOT_ELIGIBLE: 'One-time username claim has already been used or is unavailable for this account.',
    USERNAME_CLAIM_NOT_ELIGIBLE: 'One-time username claim has already been used or is unavailable.',
    VZMAIL_CONSENT_REQUIRED: 'Please accept the Terms of Service and Privacy Policy before activating VZ Mail.',
    ACCOUNTS_SYNC_UNAVAILABLE: 'Primary identity service is temporarily unreachable. Please try again shortly.',
    INVALID_URL: 'Enter a valid website URL starting with https://.',
    BILLING_ADDRESS_REQUIRED: 'Address line 1 must be at least 5 characters.',
    BILLING_CITY_REQUIRED: 'City is required.',
    BILLING_STATE_REQUIRED: 'State or province is required.',
    BILLING_POSTAL_INVALID: 'Enter a valid postal code.',
    BILLING_COUNTRY_INVALID: 'Select a valid country.',
    INVALID_PHONE: 'Enter a valid phone number (e.g. +628123456789).',
    INVALID_EMAIL: 'Enter a valid email address.',
    AVATAR_EMPTY: 'Uploaded image file is empty.',
    AVATAR_TOO_LARGE: 'Maximum photo size is 2 MB.',
    AVATAR_UNSUPPORTED_FORMAT: 'Photo format must be PNG, JPG, WebP, or AVIF.',
    WEAK_PASSWORD: 'New password must be at least 8 characters with letters and numbers.',
    INVALID_CURRENT_PASSWORD: 'Current password is incorrect.',
    INVALID_CODE: 'Invalid verification code. Please try again.',
    SETUP_EXPIRED: 'Setup session expired. Please try again.',
    NEED_ALTERNATIVE_SIGNIN: 'Keep a verified email or passkey active before disabling password sign-in.',
    CANNOT_UNLINK_LAST_SIGNIN: 'You cannot unlink your only active sign-in method.',
    PROVIDER_NOT_CONFIGURED: 'This third-party sign-in provider is not yet enabled on accounts.vz.gay.',
    SOCIAL_UNLINK_NOT_SUPPORTED: 'Unlinking third-party accounts is not yet enabled on the primary identity service.',
    CANNOT_REVOKE_CURRENT_SESSION: 'Use Sign out in the profile menu to end your current session.',
    CONFIRMATION_MISMATCH: 'Type your exact username to confirm.',
    EMAIL_SERVICE_UNAVAILABLE: 'Notification email delivery is not enabled in this environment yet.',
    EMAIL_RATE_LIMITED: 'Test email limit reached. Please try again in 10 minutes.',
    EMAIL_SEND_FAILED: 'Could not deliver the notification email. Please try again shortly.',
    EMAIL_UNSUBSCRIBED: 'Recipient has opted out of this email channel.',
    ATTACHMENT_TYPE_NOT_ALLOWED: 'Attachment type is not permitted (allowed: PDF, PNG, JPG, TXT, CSV).',
    ATTACHMENT_TOO_LARGE: 'Total attachment size exceeds the 3.5 MB limit.',
    TOO_MANY_ATTACHMENTS: 'Maximum of 3 attachments per email exceeded.',
    INVALID_ATTACHMENT_CONTENT: 'Invalid attachment payload.',
    DEFAULT: 'Something went wrong while saving changes. Please try again.',
  },
};

export function translateError(code: string | undefined, locale: Locale): string {
  if (!code) return ERROR_MESSAGES[locale].DEFAULT;
  return ERROR_MESSAGES[locale][code] ?? ERROR_MESSAGES[locale].DEFAULT;
}
