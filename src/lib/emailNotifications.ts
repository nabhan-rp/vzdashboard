// Pure email notification builder, sender identity resolver, attachment validator,
// and signed one-click unsubscribe token engine for the VZ ecosystem (`myaccount.vz.gay`).
// Uses the verified `noreply.vz.gay` sending subdomain via Cloudflare Email Sending (`SEND_EMAIL`),
// keeping apex `vz.gay` and user `@imy.li` mailboxes untouched.

export type NotificationCategory =
  | 'security'
  | 'info'
  | 'billing'
  | 'privacy'
  | 'account'
  | 'promo'
  | 'news'
  | 'community';

export type OptionalSubscriptionCategory = 'promo' | 'news';

export type NotificationLocale = 'id' | 'en';

export type EmailPreviewTheme = 'auto' | 'light' | 'dark';

export interface NotificationSenderEnv {
  MAIL_FROM_SECURITY?: string;
  MAIL_FROM_INFO?: string;
  MAIL_FROM_BILLING?: string;
  MAIL_FROM_PRIVACY?: string;
  MAIL_FROM_ACCOUNT?: string;
  MAIL_FROM_PROMO?: string;
  MAIL_FROM_NEWS?: string;
  MAIL_FROM_COMMUNITY?: string;
  MAIL_REPLY_TO?: string;
  MAIL_FROM?: string;
}

export const ALLOWED_SENDER_DOMAIN = 'noreply.vz.gay';
export const DEFAULT_REPLY_TO = 'support@vz.gay';

export const ALL_NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  'security',
  'info',
  'billing',
  'privacy',
  'account',
  'promo',
  'news',
  'community',
] as const;

export const DASHBOARD_NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  'security',
  'info',
  'billing',
  'privacy',
  'account',
  'promo',
  'news',
] as const;

export const OPTIONAL_SUBSCRIPTION_CATEGORIES: readonly OptionalSubscriptionCategory[] = [
  'promo',
  'news',
] as const;

export const DEFAULT_SENDERS: Record<NotificationCategory, string> = {
  security: 'security@noreply.vz.gay',
  info: 'info@noreply.vz.gay',
  billing: 'billing@noreply.vz.gay',
  privacy: 'privacy@noreply.vz.gay',
  account: 'account@noreply.vz.gay',
  promo: 'promo@noreply.vz.gay',
  news: 'news@noreply.vz.gay',
  community: 'community@noreply.vz.gay',
};

export const SENDER_DISPLAY_NAMES: Record<
  NotificationCategory,
  Record<NotificationLocale, string>
> = {
  security: {
    id: 'Keamanan Akun VZ',
    en: 'VZ Account Security',
  },
  info: {
    id: 'Informasi Akun VZ',
    en: 'VZ Info',
  },
  billing: {
    id: 'Penagihan VZ Pay',
    en: 'VZ Billing',
  },
  privacy: {
    id: 'Privasi & Data VZ',
    en: 'VZ Privacy',
  },
  account: {
    id: 'Akun VZ',
    en: 'VZ Account',
  },
  promo: {
    id: 'Promo & Penawaran VZ',
    en: 'VZ Promo',
  },
  news: {
    id: 'Berita & Pembaruan VZ',
    en: 'VZ News',
  },
  community: {
    id: 'Komunitas VZ',
    en: 'VZ Community',
  },
};

export interface NotificationChannelMeta {
  category: NotificationCategory;
  defaultAddress: string;
  optional: boolean;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
}

export const NOTIFICATION_CHANNELS: readonly NotificationChannelMeta[] = [
  {
    category: 'security',
    defaultAddress: DEFAULT_SENDERS.security,
    optional: false,
    titleId: 'Keamanan Akun VZ',
    titleEn: 'VZ Account Security',
    descId: 'Login baru, perubahan kata sandi, tautan akun pihak ketiga, dan pencabutan sesi perangkat.',
    descEn: 'New sign-ins, password changes, linked third-party accounts, and device sign-outs.',
  },
  {
    category: 'info',
    defaultAddress: DEFAULT_SENDERS.info,
    optional: false,
    titleId: 'Informasi Akun VZ',
    titleEn: 'VZ Info',
    descId: 'Pembaruan info pribadi, klaim nama pengguna permanen, dan aktivasi VZ Mail.',
    descEn: 'Personal info updates, permanent username claims, and VZ Mail activation.',
  },
  {
    category: 'billing',
    defaultAddress: DEFAULT_SENDERS.billing,
    optional: false,
    titleId: 'Penagihan VZ Pay',
    titleEn: 'VZ Billing',
    descId: 'Pembaruan profil penagihan serta struk dan faktur PDF resmi dari VZ Pay.',
    descEn: 'Billing profile updates and official PDF receipts and invoices from VZ Pay.',
  },
  {
    category: 'privacy',
    defaultAddress: DEFAULT_SENDERS.privacy,
    optional: false,
    titleId: 'Privasi & Data VZ',
    titleEn: 'VZ Privacy',
    descId: 'Perubahan profil publik serta konfirmasi pengunduhan salinan data akun.',
    descEn: 'Public profile updates and personal account data export confirmations.',
  },
  {
    category: 'account',
    defaultAddress: DEFAULT_SENDERS.account,
    optional: false,
    titleId: 'Akun VZ',
    titleEn: 'VZ Account',
    descId: 'Pemberitahuan status keanggotaan, pemulihan, dan perubahan siklus akun.',
    descEn: 'Account lifecycle updates, recovery notices, and membership status changes.',
  },
  {
    category: 'news',
    defaultAddress: DEFAULT_SENDERS.news,
    optional: true,
    titleId: 'Berita & Pembaruan VZ',
    titleEn: 'VZ News',
    descId: 'Buletin fitur baru, catatan rilis, dan langganan tombol Subscribe dari vz.gay serta subdomain VZ.',
    descEn: 'Product release notes, ecosystem updates, and Subscribe updates from vz.gay and VZ subdomains.',
  },
  {
    category: 'promo',
    defaultAddress: DEFAULT_SENDERS.promo,
    optional: true,
    titleId: 'Promo & Penawaran VZ',
    titleEn: 'VZ Promo',
    descId: 'Penawaran khusus, voucher layanan, dan informasi program komunitas VZ (opsional).',
    descEn: 'Special offers, service vouchers, and VZ community promotions (optional).',
  },
];

export interface EmailAttachmentInput {
  filename: string;
  contentType: string;
  contentBase64: string;
}

export interface ValidatedEmailAttachment {
  filename: string;
  contentType: string;
  contentBase64: string;
  sizeBytes: number;
}

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
]);

export const MAX_ATTACHMENT_COUNT = 3;
export const MAX_TOTAL_ATTACHMENT_BYTES = 3_500_000; // 3.5 MiB (safely under Cloudflare's 5 MiB cap)

export interface NotificationEmailMessage {
  category: NotificationCategory;
  from: string;
  fromName: string;
  to: string;
  toName?: string;
  replyTo: string;
  subject: string;
  preheader: string;
  text: string;
  html: string;
  headers: Record<string, string>;
  attachments?: ValidatedEmailAttachment[];
}

export interface NotificationEventInput {
  category: NotificationCategory;
  to: string;
  locale?: NotificationLocale;
  displayName?: string;
  username?: string;
  subjectId?: string;
  subjectEn?: string;
  preheaderId?: string;
  preheaderEn?: string;
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
  details?: Array<{ labelId: string; labelEn: string; value: string }>;
  ctaLabelId?: string;
  ctaLabelEn?: string;
  ctaUrl?: string;
  securityTip?: boolean;
  unsubscribeUrl?: string;
  attachments?: ValidatedEmailAttachment[];
  previewTheme?: EmailPreviewTheme;
  env?: NotificationSenderEnv;
}

const SIMPLE_EMAIL_RE =
  /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;

export function isOptionalSubscriptionCategory(
  category: string
): category is OptionalSubscriptionCategory {
  return category === 'promo' || category === 'news';
}

export function isValidNotificationCategory(value: unknown): value is NotificationCategory {
  return (
    typeof value === 'string' &&
    (ALL_NOTIFICATION_CATEGORIES as readonly string[]).includes(value)
  );
}

export function stripHeaderControlChars(value: string): string {
  return value.replace(/[\r\n\0]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidNotificationRecipient(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (/[\r\n\0]/.test(trimmed)) return false;
  return SIMPLE_EMAIL_RE.test(trimmed);
}

/**
 * Resolves the sender address for a notification category, strictly enforcing
 * the verified `*@noreply.vz.gay` subdomain so external or user domains can never be spoofed.
 */
export function resolveNotificationSender(
  category: NotificationCategory,
  env?: NotificationSenderEnv
): string {
  const envMap: Record<NotificationCategory, string | undefined> = {
    security: env?.MAIL_FROM_SECURITY || env?.MAIL_FROM,
    info: env?.MAIL_FROM_INFO,
    billing: env?.MAIL_FROM_BILLING,
    privacy: env?.MAIL_FROM_PRIVACY,
    account: env?.MAIL_FROM_ACCOUNT,
    promo: env?.MAIL_FROM_PROMO,
    news: env?.MAIL_FROM_NEWS,
    community: env?.MAIL_FROM_COMMUNITY,
  };
  const candidate = stripHeaderControlChars(envMap[category] || '').toLowerCase();
  if (
    candidate &&
    SIMPLE_EMAIL_RE.test(candidate) &&
    candidate.endsWith(`@${ALLOWED_SENDER_DOMAIN}`)
  ) {
    return candidate;
  }
  return DEFAULT_SENDERS[category];
}

export function resolveNotificationSenderName(
  category: NotificationCategory,
  locale: NotificationLocale
): string {
  return SENDER_DISPLAY_NAMES[category]?.[locale] ?? SENDER_DISPLAY_NAMES.info[locale];
}

export function resolveReplyToAddress(env?: NotificationSenderEnv): string {
  const candidate = stripHeaderControlChars(env?.MAIL_REPLY_TO || '').toLowerCase();
  if (
    candidate &&
    SIMPLE_EMAIL_RE.test(candidate) &&
    (candidate.endsWith('@vz.gay') || candidate.endsWith('.vz.gay'))
  ) {
    return candidate;
  }
  return DEFAULT_REPLY_TO;
}

function sanitizeCtaUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'vz.gay' && !parsed.hostname.endsWith('.vz.gay')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeAttachmentFilename(raw: string): string {
  const base = raw
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.replace(/[\r\n\0<>:"|?*]/g, '')
    .replace(/\s+/g, '-')
    .trim();
  const safe = (base || 'document.pdf').replace(/^\.+/, '').slice(0, 120);
  return safe || 'document.pdf';
}

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '1 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(clean, 'base64'));
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function validateEmailAttachments(
  raw: unknown
): { ok: true; attachments: ValidatedEmailAttachment[] } | { ok: false; error: string } {
  if (raw == null) return { ok: true, attachments: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'INVALID_ATTACHMENT_FORMAT' };
  }
  if (raw.length > MAX_ATTACHMENT_COUNT) {
    return { ok: false, error: 'TOO_MANY_ATTACHMENTS' };
  }
  const validated: ValidatedEmailAttachment[] = [];
  let totalBytes = 0;

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'INVALID_ATTACHMENT_FORMAT' };
    }
    const entry = item as Partial<EmailAttachmentInput>;
    const mime = stripHeaderControlChars(String(entry.contentType || '')).toLowerCase();
    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mime)) {
      return { ok: false, error: 'ATTACHMENT_TYPE_NOT_ALLOWED' };
    }
    const cleanB64 = String(entry.contentBase64 || '').replace(/\s+/g, '');
    if (!cleanB64 || !/^[A-Za-z0-9+/]+=*$/.test(cleanB64) || cleanB64.length % 4 !== 0) {
      return { ok: false, error: 'INVALID_ATTACHMENT_CONTENT' };
    }
    let bytes: Uint8Array;
    try {
      bytes = decodeBase64ToBytes(cleanB64);
    } catch {
      return { ok: false, error: 'INVALID_ATTACHMENT_CONTENT' };
    }
    if (bytes.byteLength === 0) {
      return { ok: false, error: 'INVALID_ATTACHMENT_CONTENT' };
    }
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      return { ok: false, error: 'ATTACHMENT_TOO_LARGE' };
    }
    validated.push({
      filename: sanitizeAttachmentFilename(String(entry.filename || 'attachment.pdf')),
      contentType: mime,
      contentBase64: cleanB64,
      sizeBytes: bytes.byteLength,
    });
  }

  return { ok: true, attachments: validated };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let b64: string;
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(bytes).toString('base64');
  } else {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    b64 = btoa(bin);
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  try {
    return decodeBase64ToBytes(padded);
  } catch {
    return null;
  }
}

async function hmacSha256Bytes(secret: string, message: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return new Uint8Array(sig);
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function createUnsubscribeToken(params: {
  ownerSub: string;
  category: OptionalSubscriptionCategory;
  secret: string;
  expiresInSeconds?: number;
  nowMs?: number;
}): Promise<string> {
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const exp = nowSec + (params.expiresInSeconds ?? 60 * 60 * 24 * 60); // 60 days
  const payload = JSON.stringify({
    s: params.ownerSub,
    c: params.category,
    e: exp,
  });
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(payload));
  const sigBytes = await hmacSha256Bytes(params.secret, payloadB64);
  return `${payloadB64}.${bytesToBase64Url(sigBytes)}`;
}

export async function verifyUnsubscribeToken(params: {
  token: string;
  secret: string;
  nowMs?: number;
}): Promise<
  | { valid: true; ownerSub: string; category: OptionalSubscriptionCategory }
  | { valid: false; reason: 'MALFORMED' | 'INVALID_SIGNATURE' | 'EXPIRED' | 'INVALID_CATEGORY' }
> {
  const parts = String(params.token || '').trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'MALFORMED' };
  }
  const [payloadB64, sigB64] = parts;
  const actualSig = base64UrlToBytes(sigB64);
  if (!actualSig) {
    return { valid: false, reason: 'MALFORMED' };
  }
  const expectedSig = await hmacSha256Bytes(params.secret, payloadB64);
  if (!constantTimeEqualBytes(actualSig, expectedSig)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }
  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) {
    return { valid: false, reason: 'MALFORMED' };
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      s?: unknown;
      c?: unknown;
      e?: unknown;
    };
    if (typeof parsed.s !== 'string' || !parsed.s.trim()) {
      return { valid: false, reason: 'MALFORMED' };
    }
    if (!isOptionalSubscriptionCategory(String(parsed.c))) {
      return { valid: false, reason: 'INVALID_CATEGORY' };
    }
    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    if (typeof parsed.e !== 'number' || parsed.e < nowSec) {
      return { valid: false, reason: 'EXPIRED' };
    }
    return {
      valid: true,
      ownerSub: parsed.s.trim(),
      category: parsed.c as OptionalSubscriptionCategory,
    };
  } catch {
    return { valid: false, reason: 'MALFORMED' };
  }
}

export function buildUnsubscribeUrl(appUrl: string, token: string): string {
  const origin = appUrl.replace(/\/+$/, '');
  return `${origin}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
}

function getReasonSentText(
  category: NotificationCategory,
  locale: NotificationLocale,
  username: string
): string {
  const accountRef = username ? `(@${username})` : '';
  if (category === 'promo') {
    return locale === 'id'
      ? `Anda menerima email ini karena Anda mengaktifkan langganan Promo & Penawaran VZ pada Akun VZ ${accountRef}.`.trim()
      : `You received this email because VZ Promo offers are enabled on your VZ Account ${accountRef}.`.trim();
  }
  if (category === 'news') {
    return locale === 'id'
      ? `Anda menerima email ini karena Anda berlangganan Berita & Pembaruan Ekosistem VZ pada Akun VZ ${accountRef}.`.trim()
      : `You received this email because you subscribed to VZ News & Ecosystem Updates on your VZ Account ${accountRef}.`.trim();
  }
  if (category === 'billing') {
    return locale === 'id'
      ? `Ini adalah pemberitahuan penagihan dan transaksi resmi untuk Akun VZ ${accountRef}.`.trim()
      : `This is an official billing and transaction notice for your VZ Account ${accountRef}.`.trim();
  }
  if (category === 'security') {
    return locale === 'id'
      ? `Ini adalah pemberitahuan keamanan wajib untuk melindungi Akun VZ ${accountRef}.`.trim()
      : `This is a mandatory security alert to help protect your VZ Account ${accountRef}.`.trim();
  }
  return locale === 'id'
    ? `Email pemberitahuan layanan otomatis ini dikirim terkait aktivitas pada Akun VZ ${accountRef}.`.trim()
    : `This automated service notification was sent regarding activity on your VZ Account ${accountRef}.`.trim();
}

export function buildNotificationEmail(
  input: NotificationEventInput
): NotificationEmailMessage | null {
  if (!isValidNotificationRecipient(input.to)) return null;

  const locale: NotificationLocale = input.locale === 'en' ? 'en' : 'id';
  const from = resolveNotificationSender(input.category, input.env);
  const fromName = resolveNotificationSenderName(input.category, locale);
  const replyTo = resolveReplyToAddress(input.env);
  const to = stripHeaderControlChars(input.to);
  const greetingName = stripHeaderControlChars(input.displayName || input.username || '');
  const cleanUsername = stripHeaderControlChars(input.username || '');

  const title = stripHeaderControlChars(locale === 'id' ? input.titleId : input.titleEn);
  const customSubject = stripHeaderControlChars(
    (locale === 'id' ? input.subjectId : input.subjectEn) || ''
  );
  const subject = (customSubject || title).slice(0, 140);

  const body = (locale === 'id' ? input.bodyId : input.bodyEn).trim();
  const rawPreheader = stripHeaderControlChars(
    (locale === 'id' ? input.preheaderId : input.preheaderEn) || body.split('\n')[0] || title
  );
  const preheader = rawPreheader.slice(0, 140);

  const greeting = greetingName
    ? locale === 'id'
      ? `Halo ${greetingName},`
      : `Hi ${greetingName},`
    : locale === 'id'
    ? 'Halo,'
    : 'Hello,';

  const safeDetails = (input.details ?? [])
    .map((d) => ({
      label: stripHeaderControlChars(locale === 'id' ? d.labelId : d.labelEn),
      value: stripHeaderControlChars(d.value),
    }))
    .filter((d) => d.label && d.value);

  const safeCtaUrl = sanitizeCtaUrl(input.ctaUrl);
  const safeCtaLabel = safeCtaUrl
    ? stripHeaderControlChars(
        (locale === 'id' ? input.ctaLabelId : input.ctaLabelEn) ||
          (locale === 'id' ? 'Buka Dasbor Akun VZ' : 'Open VZ Account Dashboard')
      )
    : null;

  const safeUnsubscribeUrl = isOptionalSubscriptionCategory(input.category)
    ? sanitizeCtaUrl(input.unsubscribeUrl)
    : null;

  const attachments = input.attachments && input.attachments.length > 0 ? input.attachments : undefined;
  const showSecurityTip = input.securityTip ?? input.category === 'security';

  const securityTipTitle =
    locale === 'id' ? 'Tidak mengenali aktivitas ini?' : "Don't recognize this activity?";
  const securityTipText =
    locale === 'id'
      ? 'Segera tinjau keamanan akun Anda di https://myaccount.vz.gay/?section=security dan keluarkan perangkat yang tidak Anda kenal.'
      : 'Review your account security immediately at https://myaccount.vz.gay/?section=security and sign out any unrecognized devices.';

  const reasonSent = getReasonSentText(input.category, locale, cleanUsername);
  const supportNotice =
    locale === 'id'
      ? `Butuh bantuan? Hubungi ${replyTo} atau kunjungi pusat bantuan resmi VZ.`
      : `Need help? Contact ${replyTo} or visit the official VZ Help Center.`;

  const headers: Record<string, string> = {
    'X-VZ-Notification-Category': input.category,
  };
  if (safeUnsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${safeUnsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  // Balanced Plain-Text counterpart (critical for spam filters)
  const textLines: string[] = [
    `${fromName} (${from})`,
    '========================================',
    '',
    greeting,
    '',
    title,
    '',
    body,
  ];
  if (safeDetails.length > 0) {
    textLines.push('');
    for (const row of safeDetails) {
      textLines.push(`- ${row.label}: ${row.value}`);
    }
  }
  if (attachments && attachments.length > 0) {
    textLines.push(
      '',
      locale === 'id' ? 'Lampiran dokumen:' : 'Attached documents:',
      ...attachments.map((att) => `- ${att.filename} (${formatAttachmentSize(att.sizeBytes)})`)
    );
  }
  if (safeCtaUrl && safeCtaLabel) {
    textLines.push('', `${safeCtaLabel}: ${safeCtaUrl}`);
  }
  if (showSecurityTip) {
    textLines.push('', `${securityTipTitle} ${securityTipText}`);
  }
  textLines.push(
    '',
    '----------------------------------------',
    reasonSent,
    supportNotice,
    locale === 'id'
      ? 'Kelola preferensi email: https://myaccount.vz.gay/?section=data'
      : 'Manage email preferences: https://myaccount.vz.gay/?section=data'
  );
  if (safeUnsubscribeUrl) {
    textLines.push(
      locale === 'id'
        ? `Berhenti berlangganan kanal ini: ${safeUnsubscribeUrl}`
        : `Unsubscribe from this channel: ${safeUnsubscribeUrl}`
    );
  }
  textLines.push('© 2026 VZ Ecosystem · https://www.vz.gay');

  // HTML sections — Clean Google/Stripe minimalist aesthetic with automatic Dark Mode
  const detailsHtml =
    safeDetails.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="vz-detail-box" style="margin:22px 0 0;border-collapse:separate;border-spacing:0;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;">${safeDetails
          .map(
            (row, idx) =>
              `<tr><td class="vz-detail-label" style="padding:11px 16px;font-size:13px;line-height:1.45;color:#57606A;${
                idx > 0 ? 'border-top:1px solid #EAEEF2;' : ''
              }width:40%;vertical-align:top;">${escapeEmailHtml(
                row.label
              )}</td><td class="vz-detail-value" style="padding:11px 16px;font-size:13px;line-height:1.45;font-weight:600;color:#1F2328;font-variant-numeric:tabular-nums;${
                idx > 0 ? 'border-top:1px solid #EAEEF2;' : ''
              }vertical-align:top;word-break:break-word;">${escapeEmailHtml(row.value)}</td></tr>`
          )
          .join('')}</table>`
      : '';

  const attachmentsHtml =
    attachments && attachments.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="vz-attach-box" style="margin:18px 0 0;border-collapse:separate;border-spacing:0;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;">
          <tr><td style="padding:12px 16px 6px;font-size:12px;font-weight:600;color:#57606A;" class="vz-muted">${escapeEmailHtml(
            locale === 'id' ? 'Lampiran dokumen resmi' : 'Official document attachments'
          )}</td></tr>
          ${attachments
            .map(
              (att) =>
                `<tr><td style="padding:4px 16px 12px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                      <td style="width:34px;vertical-align:middle;">
                        <span style="display:inline-block;padding:4px 6px;border-radius:6px;background:#0B57D0;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.04em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeEmailHtml(
                          att.contentType === 'application/pdf' ? 'PDF' : 'FILE'
                        )}</span>
                      </td>
                      <td style="padding-left:8px;vertical-align:middle;">
                        <div class="vz-text" style="font-size:13px;font-weight:600;color:#1F2328;word-break:break-word;">${escapeEmailHtml(
                          att.filename
                        )}</div>
                        <div class="vz-muted" style="font-size:12px;color:#57606A;font-variant-numeric:tabular-nums;">${escapeEmailHtml(
                          `${att.contentType} · ${formatAttachmentSize(att.sizeBytes)}`
                        )}</div>
                      </td>
                    </tr>
                  </table>
                </td></tr>`
            )
            .join('')}
        </table>`
      : '';

  const ctaHtml =
    safeCtaUrl && safeCtaLabel
      ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 0;">
          <tr>
            <td align="center" class="vz-cta-cell" style="border-radius:999px;background:#0B57D0;">
              <a href="${escapeEmailHtml(
                safeCtaUrl
              )}" target="_blank" rel="noopener noreferrer" class="vz-cta-btn" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;line-height:1.2;color:#FFFFFF;text-decoration:none;border-radius:999px;">${escapeEmailHtml(
          safeCtaLabel
        )}</a>
            </td>
          </tr>
        </table>
        <p class="vz-muted" style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#57606A;word-break:break-all;">${escapeEmailHtml(
          locale === 'id'
            ? 'Jika tombol tidak berfungsi, salin tautan ini: '
            : 'If the button does not work, copy this link: '
        )}<a href="${escapeEmailHtml(
          safeCtaUrl
        )}" class="vz-link" style="color:#0B57D0;text-decoration:underline;">${escapeEmailHtml(
          safeCtaUrl
        )}</a></p>`
      : '';

  const tipHtml = showSecurityTip
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="vz-tip-box" style="margin:22px 0 0;border-collapse:separate;border-spacing:0;background:#FFF8E6;border:1px solid #F3DC9B;border-radius:12px;">
        <tr><td class="vz-tip-text" style="padding:14px 16px;font-size:13px;line-height:1.55;color:#5C4300;">
          <strong style="font-weight:600;">${escapeEmailHtml(securityTipTitle)}</strong> ${escapeEmailHtml(
            securityTipText
          )}
        </td></tr>
      </table>`
    : '';

  const footerLinks: Array<{ label: string; href: string }> = [
    {
      label: locale === 'id' ? 'Privasi' : 'Privacy',
      href: 'https://www.vz.gay/privacy',
    },
    {
      label: locale === 'id' ? 'Persyaratan' : 'Terms',
      href: 'https://www.vz.gay/terms',
    },
    {
      label: locale === 'id' ? 'Pusat Bantuan' : 'Help Center',
      href: 'https://support.vz.gay',
    },
    {
      label: locale === 'id' ? 'Preferensi Email' : 'Email Preferences',
      href: 'https://myaccount.vz.gay/?section=data',
    },
  ];
  if (safeUnsubscribeUrl) {
    footerLinks.push({
      label: locale === 'id' ? 'Berhenti Berlangganan' : 'Unsubscribe',
      href: safeUnsubscribeUrl,
    });
  }

  const footerLinksHtml = footerLinks
    .map(
      (link) =>
        `<a href="${escapeEmailHtml(
          link.href
        )}" class="vz-footer-link" style="color:#57606A;text-decoration:underline;">${escapeEmailHtml(
          link.label
        )}</a>`
    )
    .join(' &nbsp;&middot;&nbsp; ');

  const safeBodyHtml = escapeEmailHtml(body).replace(/\n/g, '<br/>');
  const forceDarkClass = input.previewTheme === 'dark' ? 'vz-force-dark' : '';
  const colorSchemeContent =
    input.previewTheme === 'light'
      ? 'light only'
      : input.previewTheme === 'dark'
      ? 'dark only'
      : 'light dark';

  const darkRules = `
    .vz-bg { background-color: #0D1117 !important; color: #F0F6FC !important; }
    .vz-card { background-color: #161B22 !important; border-color: #30363D !important; }
    .vz-header-border { border-bottom-color: #262C36 !important; }
    .vz-text { color: #F0F6FC !important; }
    .vz-body { color: #C9D1D9 !important; }
    .vz-muted { color: #9198A1 !important; }
    .vz-detail-box, .vz-attach-box { background-color: #0D1117 !important; border-color: #30363D !important; }
    .vz-detail-label { color: #9198A1 !important; border-top-color: #262C36 !important; }
    .vz-detail-value { color: #F0F6FC !important; border-top-color: #262C36 !important; }
    .vz-cta-cell { background-color: #3B82F6 !important; }
    .vz-cta-btn { color: #FFFFFF !important; }
    .vz-link { color: #58A6FF !important; }
    .vz-tip-box { background-color: #261E0F !important; border-color: #5C4518 !important; }
    .vz-tip-text { color: #F2CC60 !important; }
    .vz-divider { border-top-color: #262C36 !important; }
    .vz-footer-link { color: #9198A1 !important; }
  `;

  const styleBlock = `
    :root { color-scheme: ${colorSchemeContent}; supported-color-schemes: ${colorSchemeContent}; }
    body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    ${
      input.previewTheme === 'dark'
        ? darkRules
        : input.previewTheme === 'light'
        ? ''
        : `@media (prefers-color-scheme: dark) { ${darkRules} }`
    }
    @media only screen and (max-width: 600px) {
      .vz-outer-pad { padding: 16px 12px !important; }
      .vz-card-pad { padding: 24px 20px !important; }
      .vz-detail-label, .vz-detail-value { display: block !important; width: 100% !important; box-sizing: border-box !important; }
      .vz-detail-label { padding-bottom: 2px !important; }
      .vz-detail-value { padding-top: 2px !important; border-top: none !important; }
    }
  `;

  const preheaderSpacer = '&zwnj;&nbsp;'.repeat(28);

  const html = `<!doctype html>
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="${colorSchemeContent}" />
  <meta name="supported-color-schemes" content="${colorSchemeContent}" />
  <title>${escapeEmailHtml(subject)}</title>
  <style>${styleBlock}</style>
</head>
<body class="vz-bg ${forceDarkClass}" style="margin:0;padding:0;background-color:#F6F8FA;color:#1F2328;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Plus Jakarta Sans',Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:transparent;">${escapeEmailHtml(
    preheader
  )}${preheaderSpacer}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="vz-bg" style="background-color:#F6F8FA;">
    <tr>
      <td align="center" class="vz-outer-pad" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
          <tr>
            <td class="vz-card vz-card-pad" style="background-color:#FFFFFF;border:1px solid #E1E4E8;border-radius:16px;padding:32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="vz-header-border" style="border-bottom:1px solid #EAEEF2;padding-bottom:18px;margin-bottom:22px;">
                <tr>
                  <td style="width:36px;vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="width:32px;height:32px;border-radius:8px;background-color:#0B0D11;color:#FFFFFF;font-size:13px;font-weight:700;letter-spacing:-0.02em;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">VZ</td>
                      </tr>
                    </table>
                  </td>
                  <td style="padding-left:10px;vertical-align:middle;">
                    <div class="vz-text" style="font-size:14px;font-weight:600;line-height:1.25;color:#1F2328;">${escapeEmailHtml(
                      fromName
                    )}</div>
                    <div class="vz-muted" style="font-size:12px;line-height:1.3;color:#57606A;">${escapeEmailHtml(
                      from
                    )}</div>
                  </td>
                </tr>
              </table>

              <h1 class="vz-text" style="margin:0 0 14px;font-size:20px;font-weight:600;line-height:1.35;letter-spacing:-0.01em;color:#1F2328;">${escapeEmailHtml(
                title
              )}</h1>
              <p class="vz-text" style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#1F2328;">${escapeEmailHtml(
                greeting
              )}</p>
              <p class="vz-body" style="margin:0;font-size:14px;line-height:1.65;color:#424A53;">${safeBodyHtml}</p>
              ${detailsHtml}
              ${attachmentsHtml}
              ${ctaHtml}
              ${tipHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 8px 8px;text-align:left;">
              <p class="vz-muted" style="margin:0 0 6px;font-size:12px;line-height:1.55;color:#57606A;">${escapeEmailHtml(
                reasonSent
              )}</p>
              <p class="vz-muted" style="margin:0 0 10px;font-size:12px;line-height:1.55;color:#57606A;">${escapeEmailHtml(
                supportNotice
              )}</p>
              <p class="vz-muted" style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#57606A;">${footerLinksHtml}</p>
              <p class="vz-muted" style="margin:0;font-size:11px;line-height:1.5;color:#6E7781;">&copy; 2026 VZ Ecosystem &middot; vz.gay &middot; ${escapeEmailHtml(
                locale === 'id' ? 'Email resmi terverifikasi' : 'Verified official email'
              )}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    category: input.category,
    from,
    fromName,
    to,
    toName: greetingName || undefined,
    replyTo,
    subject,
    preheader,
    text: textLines.join('\n'),
    html,
    headers,
    ...(attachments ? { attachments } : {}),
  };
}

export function buildBillingUpdatedEmail(params: {
  to: string;
  locale: NotificationLocale;
  displayName: string;
  username: string;
  companyName: string;
  city: string;
  countryCode: string;
  preferredCurrency: 'IDR' | 'USD';
  paperlessReceiptDefault: boolean;
  autoRenewDefault: boolean;
  env?: NotificationSenderEnv;
}): NotificationEmailMessage | null {
  return buildNotificationEmail({
    category: 'billing',
    to: params.to,
    locale: params.locale,
    displayName: params.displayName,
    username: params.username,
    subjectId: 'Profil penagihan VZ Pay Anda telah diperbarui',
    subjectEn: 'Your VZ Pay billing profile was updated',
    preheaderId: 'Perubahan alamat faktur dan preferensi struk digital VZ Pay Anda sudah tersimpan.',
    preheaderEn: 'Your VZ Pay invoice address and digital receipt preferences have been saved.',
    titleId: 'Profil penagihan VZ Pay Anda diperbarui',
    titleEn: 'Your VZ Pay billing profile was updated',
    bodyId:
      'Pengaturan penagihan, alamat faktur, dan preferensi struk digital untuk Akun VZ Anda telah disimpan.',
    bodyEn:
      'Your billing address, invoice details, and digital receipt preferences for your VZ Account have been saved.',
    details: [
      ...(params.companyName
        ? [{ labelId: 'Organisasi / Perusahaan', labelEn: 'Company / Organization', value: params.companyName }]
        : []),
      {
        labelId: 'Lokasi penagihan',
        labelEn: 'Billing location',
        value: [params.city, params.countryCode].filter(Boolean).join(', ') || params.countryCode,
      },
      {
        labelId: 'Mata uang',
        labelEn: 'Currency',
        value: params.preferredCurrency === 'USD' ? 'USD (US Dollar)' : 'IDR (Rupiah)',
      },
      {
        labelId: 'Struk & faktur digital',
        labelEn: 'Digital receipts & invoices',
        value: params.paperlessReceiptDefault
          ? params.locale === 'id'
            ? `Aktif (dikirim ke ${params.to})`
            : `Enabled (sent to ${params.to})`
          : params.locale === 'id'
          ? 'Nonaktif'
          : 'Disabled',
      },
      {
        labelId: 'Perpanjangan otomatis',
        labelEn: 'Auto-renewal',
        value: params.autoRenewDefault
          ? params.locale === 'id'
            ? 'Aktif'
            : 'Enabled'
          : params.locale === 'id'
          ? 'Nonaktif'
          : 'Disabled',
      },
    ],
    ctaLabelId: 'Lihat Profil Penagihan',
    ctaLabelEn: 'View Billing Profile',
    ctaUrl: 'https://myaccount.vz.gay/?section=personal',
    securityTip: false,
    env: params.env,
  });
}

export function buildTestNotificationEmail(params: {
  category: NotificationCategory;
  to: string;
  locale: NotificationLocale;
  displayName: string;
  username: string;
  unsubscribeUrl?: string;
  env?: NotificationSenderEnv;
}): NotificationEmailMessage | null {
  const sender = resolveNotificationSender(params.category, params.env);
  const senderName = resolveNotificationSenderName(params.category, params.locale);
  return buildNotificationEmail({
    category: params.category,
    to: params.to,
    locale: params.locale,
    displayName: params.displayName,
    username: params.username,
    subjectId: `Uji kirim ${senderName} — Notifikasi Akun VZ aktif`,
    subjectEn: `${senderName} test — Your VZ Account notifications are active`,
    preheaderId: `Pesan uji coba dari ${senderName} (${sender}) untuk memastikan pengiriman lancar.`,
    preheaderEn: `Test message from ${senderName} (${sender}) confirming reliable delivery.`,
    titleId: `Notifikasi resmi ${senderName} aktif`,
    titleEn: `${senderName} notifications are active`,
    bodyId:
      'Email uji coba ini memastikan identitas pengirim, tampilan pesan, dan pengiriman notifikasi resmi dari ekosistem VZ sudah berjalan normal ke kotak masuk Anda.',
    bodyEn:
      'This test email confirms that your official VZ ecosystem sender identity, message layout, and delivery pipeline are working properly in your inbox.',
    details: [
      { labelId: 'Nama pengirim', labelEn: 'Sender name', value: senderName },
      { labelId: 'Alamat resmi', labelEn: 'Official address', value: sender },
      { labelId: 'Akun', labelEn: 'Account', value: `@${params.username}` },
      { labelId: 'Tujuan', labelEn: 'Recipient', value: params.to },
    ],
    ctaLabelId: 'Buka Pengaturan Email',
    ctaLabelEn: 'Open Email Settings',
    ctaUrl: 'https://myaccount.vz.gay/?section=data',
    securityTip: params.category === 'security',
    unsubscribeUrl: params.unsubscribeUrl,
    env: params.env,
  });
}

/**
 * Generates an interactive preview email for the dashboard Email Preview modal,
 * including a realistic VZ Pay PDF invoice attachment preview on `billing`.
 */
export function buildPreviewNotificationEmail(params: {
  category: NotificationCategory;
  to: string;
  locale: NotificationLocale;
  displayName: string;
  username: string;
  previewTheme: EmailPreviewTheme;
  env?: NotificationSenderEnv;
}): NotificationEmailMessage | null {
  const base = {
    category: params.category,
    to: params.to,
    locale: params.locale,
    displayName: params.displayName,
    username: params.username,
    previewTheme: params.previewTheme,
    env: params.env,
  };

  if (params.category === 'security') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Login baru terdeteksi di Akun VZ Anda',
      subjectEn: 'New sign-in detected on your VZ Account',
      preheaderId: 'Perangkat baru masuk ke Akun VZ Anda dari Chrome di Bandung, ID.',
      preheaderEn: 'A new device signed in to your VZ Account from Chrome in Bandung, ID.',
      titleId: 'Login baru pada perangkat Anda',
      titleEn: 'New sign-in on your account',
      bodyId:
        'Akun VZ Anda baru saja digunakan untuk masuk pada perangkat berikut. Jika ini memang Anda, tidak ada tindakan yang perlu dilakukan.',
      bodyEn:
        'Your VZ Account was just used to sign in on the device below. If this was you, no further action is needed.',
      details: [
        { labelId: 'Perangkat', labelEn: 'Device', value: 'Chrome · macOS' },
        { labelId: 'Lokasi perkiraan', labelEn: 'Approximate location', value: 'Bandung, Indonesia' },
        { labelId: 'Waktu', labelEn: 'Time', value: '16 Des 2026, 17:42 WIB' },
      ],
      ctaLabelId: 'Tinjau Aktivitas Keamanan',
      ctaLabelEn: 'Review Security Activity',
      ctaUrl: 'https://myaccount.vz.gay/?section=security',
      securityTip: true,
    });
  }

  if (params.category === 'billing') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Bukti Pembayaran & Faktur VZ Pay #INV-2026-1208',
      subjectEn: 'VZ Pay Payment Receipt & Invoice #INV-2026-1208',
      preheaderId: 'Pembayaran Rp 49.000 berhasil diterima. Faktur PDF terlampir pada email ini.',
      preheaderEn: 'Payment of Rp 49,000 received. Your PDF invoice is attached to this email.',
      titleId: 'Pembayaran VZ Pay Anda berhasil diterima',
      titleEn: 'Your VZ Pay payment was received',
      bodyId:
        'Terima kasih atas pembayaran Anda. Rincian transaksi tercantum di bawah ini dan salinan faktur PDF resmi telah dilampirkan untuk arsip Anda.',
      bodyEn:
        'Thank you for your payment. Your transaction summary is below and an official PDF invoice has been attached for your records.',
      details: [
        { labelId: 'Nomor faktur', labelEn: 'Invoice number', value: 'INV-2026-1208' },
        { labelId: 'Layanan', labelEn: 'Service', value: 'VZ Storage Plus (Bulanan)' },
        { labelId: 'Total dibayar', labelEn: 'Amount paid', value: 'Rp 49.000' },
        { labelId: 'Status', labelEn: 'Status', value: params.locale === 'id' ? 'Lunas' : 'Paid' },
      ],
      attachments: [
        {
          filename: 'Faktur-VZPay-INV-2026-1208.pdf',
          contentType: 'application/pdf',
          contentBase64: 'JVBERi0xLjQK',
          sizeBytes: 145_408,
        },
      ],
      ctaLabelId: 'Lihat Riwayat VZ Pay',
      ctaLabelEn: 'View VZ Pay Billing',
      ctaUrl: 'https://pay.vz.gay',
      securityTip: false,
    });
  }

  if (params.category === 'promo') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Penawaran khusus kuota ekstra untuk anggota Akun VZ',
      subjectEn: 'Special bonus storage offer for VZ Account members',
      preheaderId: 'Nikmati potongan langganan ekosistem VZ khusus untuk akun aktif Anda.',
      preheaderEn: 'Enjoy a member discount across VZ ecosystem plans for your active account.',
      titleId: 'Penawaran khusus anggota Ekosistem VZ',
      titleEn: 'Member-only offer across the VZ Ecosystem',
      bodyId:
        'Sebagai pengguna aktif Akun VZ, Anda berhak atas potongan 25% untuk peningkatan kapasitas VZ Files dan fitur produktivitas VZ Desk hingga akhir bulan ini.',
      bodyEn:
        'As an active VZ Account member, you are eligible for 25% off VZ Files storage upgrades and VZ Desk productivity plans through the end of this month.',
      details: [
        { labelId: 'Kode penawaran', labelEn: 'Offer code', value: 'VZMEMBER25' },
        { labelId: 'Berlaku hingga', labelEn: 'Valid until', value: '31 Des 2026' },
      ],
      ctaLabelId: 'Lihat Detail Penawaran',
      ctaLabelEn: 'View Offer Details',
      ctaUrl: 'https://www.vz.gay',
      unsubscribeUrl: 'https://myaccount.vz.gay/api/notifications/unsubscribe?token=preview',
      securityTip: false,
    });
  }

  if (params.category === 'news') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Pembaruan Ekosistem VZ: VZ Forum & Ringkasan Layanan Baru',
      subjectEn: 'VZ Ecosystem Update: VZ Forum & New Service Summaries',
      preheaderId: 'Simak fitur terbaru di vz.gay, sinkronisasi VZ Forum, dan peningkatan dasbor.',
      preheaderEn: 'Explore the latest updates on vz.gay, VZ Forum sync, and dashboard improvements.',
      titleId: 'Yang baru di Ekosistem VZ bulan ini',
      titleEn: "What's new in the VZ Ecosystem this month",
      bodyId:
        'Ringkasan pembaruan dari langganan berita vz.gay Anda: VZ Forum kini terintegrasi penuh dengan Akun VZ, dan seluruh layanan aktif dapat dipantau langsung dari satu dasbor.',
      bodyEn:
        'Here is your vz.gay newsletter update: VZ Forum is now fully integrated with VZ Account, and all active ecosystem services can be reviewed from one unified dashboard.',
      details: [
        { labelId: 'Edisi', labelEn: 'Edition', value: 'Desember 2026' },
        { labelId: 'Sumber langganan', labelEn: 'Subscription source', value: 'vz.gay & Subdomain VZ' },
      ],
      ctaLabelId: 'Baca Selengkapnya di VZ',
      ctaLabelEn: 'Read More on VZ',
      ctaUrl: 'https://www.vz.gay',
      unsubscribeUrl: 'https://myaccount.vz.gay/api/notifications/unsubscribe?token=preview',
      securityTip: false,
    });
  }

  if (params.category === 'privacy') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Salinan data Akun VZ Anda siap diunduh',
      subjectEn: 'Your VZ Account data copy is ready',
      preheaderId: 'Konfirmasi permintaan ekspor salinan data pribadi dari dasbor Akun VZ.',
      preheaderEn: 'Confirmation of your personal data export request from the VZ Account dashboard.',
      titleId: 'Konfirmasi pengunduhan salinan data',
      titleEn: 'Personal data export confirmation',
      bodyId:
        'Arsip portabel data pribadi Akun VZ Anda baru saja diminta dari menu Data & pengaturan. Pastikan berkas disimpan di tempat yang aman.',
      bodyEn:
        'A portable archive of your VZ Account data was requested from Data & settings. Please store the downloaded file securely.',
      details: [
        { labelId: 'Format arsip', labelEn: 'Archive format', value: 'JSON Portabel' },
        { labelId: 'Akun', labelEn: 'Account', value: `@${params.username}` },
      ],
      ctaLabelId: 'Kelola Privasi & Data',
      ctaLabelEn: 'Manage Privacy & Data',
      ctaUrl: 'https://myaccount.vz.gay/?section=privacy',
      securityTip: true,
    });
  }

  if (params.category === 'account') {
    return buildNotificationEmail({
      ...base,
      subjectId: 'Pembaruan status Akun VZ Anda',
      subjectEn: 'Your VZ Account status update',
      preheaderId: 'Akun VZ Anda aktif dan tersinkronisasi di seluruh layanan ekosistem.',
      preheaderEn: 'Your VZ Account is active and synced across ecosystem services.',
      titleId: 'Status Akun VZ Anda aktif',
      titleEn: 'Your VZ Account status is active',
      bodyId:
        'Identitas utama Akun VZ Anda dalam kondisi aktif dan siap digunakan untuk masuk ke seluruh layanan resmi ekosistem VZ.',
      bodyEn:
        'Your VZ Account identity is active and ready to sign in across all official VZ ecosystem services.',
      details: [
        { labelId: 'Nama pengguna', labelEn: 'Username', value: `@${params.username}` },
        { labelId: 'Email utama', labelEn: 'Primary email', value: params.to },
      ],
      ctaLabelId: 'Buka Dasbor Akun VZ',
      ctaLabelEn: 'Open VZ Account Dashboard',
      ctaUrl: 'https://myaccount.vz.gay/',
      securityTip: false,
    });
  }

  return buildTestNotificationEmail({
    category: params.category,
    to: params.to,
    locale: params.locale,
    displayName: params.displayName,
    username: params.username,
    env: params.env,
  });
}

export function renderUnsubscribeHtmlPage(params: {
  locale: NotificationLocale;
  category?: OptionalSubscriptionCategory;
  success: boolean;
  dashboardUrl?: string;
}): string {
  const locale = params.locale === 'en' ? 'en' : 'id';
  const dashboardUrl = sanitizeCtaUrl(params.dashboardUrl) || 'https://myaccount.vz.gay/?section=data';
  const channelLabel = params.category
    ? resolveNotificationSenderName(params.category, locale)
    : locale === 'id'
    ? 'Notifikasi opsional VZ'
    : 'VZ optional emails';

  const heading = params.success
    ? locale === 'id'
      ? 'Anda telah berhenti berlangganan'
      : 'You have been unsubscribed'
    : locale === 'id'
    ? 'Tautan berhenti berlangganan tidak valid'
    : 'Unsubscribe link is invalid or expired';

  const description = params.success
    ? locale === 'id'
      ? `Email dari kanal ${channelLabel} telah dinonaktifkan untuk Akun VZ Anda. Anda tetap menerima notifikasi keamanan dan penagihan penting, dan dapat mengaktifkannya kembali kapan saja melalui dasbor.`
      : `Emails from ${channelLabel} have been turned off for your VZ Account. You will still receive essential security and billing alerts, and you can re-enable this channel anytime in your dashboard.`
    : locale === 'id'
    ? 'Tautan ini sudah kedaluwarsa atau tidak dapat diverifikasi. Anda tetap dapat mengatur preferensi email secara langsung di dasbor Akun VZ.'
    : 'This link has expired or could not be verified. You can manage your email preferences directly in your VZ Account dashboard.';

  const ctaLabel =
    locale === 'id' ? 'Kelola Preferensi di Akun VZ' : 'Manage Preferences in VZ Account';

  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <title>${escapeEmailHtml(heading)} — Akun VZ</title>
  <style>
    :root { color-scheme: light dark; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #F6F8FA; color: #1F2328; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
    .card { width: 100%; max-width: 460px; background: #FFFFFF; border: 1px solid #E1E4E8; border-radius: 16px; padding: 32px; }
    .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; }
    .mark { width: 32px; height: 32px; border-radius: 8px; background: #0B0D11; color: #FFFFFF; font-weight: 700; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; }
    .brand-name { font-size: 14px; font-weight: 600; }
    h1 { margin: 0 0 12px; font-size: 20px; line-height: 1.35; }
    p { margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #424A53; }
    .btn { display: inline-block; padding: 11px 22px; border-radius: 999px; background: #0B57D0; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; }
    .foot { margin-top: 20px; font-size: 12px; color: #57606A; }
    @media (prefers-color-scheme: dark) {
      body { background: #0D1117; color: #F0F6FC; }
      .card { background: #161B22; border-color: #30363D; }
      p, .foot { color: #9198A1; }
      .btn { background: #3B82F6; }
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand"><span class="mark">VZ</span><span class="brand-name">${escapeEmailHtml(
      locale === 'id' ? 'Akun VZ' : 'VZ Account'
    )}</span></div>
    <h1>${escapeEmailHtml(heading)}</h1>
    <p>${escapeEmailHtml(description)}</p>
    <a class="btn" href="${escapeEmailHtml(dashboardUrl)}">${escapeEmailHtml(ctaLabel)}</a>
    <div class="foot">&copy; 2026 VZ Ecosystem &middot; vz.gay</div>
  </main>
</body>
</html>`;
}
