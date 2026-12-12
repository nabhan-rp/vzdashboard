// Pure transactional email notification builder & sender resolver for `myaccount.vz.gay`.
// Uses the verified `noreply.vz.gay` sending subdomain via Cloudflare Email Sending (`SEND_EMAIL`),
// matching `vzaccounts` (`accounts.vz.gay`) so apex `vz.gay` and user `@imy.li` mailboxes stay untouched.

export type NotificationCategory = 'security' | 'info' | 'billing' | 'privacy' | 'account';

export type NotificationLocale = 'id' | 'en';

export interface NotificationSenderEnv {
  MAIL_FROM_SECURITY?: string;
  MAIL_FROM_INFO?: string;
  MAIL_FROM_BILLING?: string;
  MAIL_FROM_PRIVACY?: string;
  MAIL_FROM_ACCOUNT?: string;
  MAIL_FROM?: string;
}

export const ALLOWED_SENDER_DOMAIN = 'noreply.vz.gay';

export const DEFAULT_SENDERS: Record<NotificationCategory, string> = {
  security: 'security@noreply.vz.gay',
  info: 'info@noreply.vz.gay',
  billing: 'billing@noreply.vz.gay',
  privacy: 'privacy@noreply.vz.gay',
  account: 'account@noreply.vz.gay',
};

export const SENDER_DISPLAY_NAMES: Record<NotificationCategory, Record<NotificationLocale, string>> = {
  security: {
    id: 'Keamanan Akun VZ',
    en: 'VZ Account Security',
  },
  info: {
    id: 'Informasi Akun VZ',
    en: 'VZ Account Info',
  },
  billing: {
    id: 'Penagihan VZ Pay',
    en: 'VZ Pay Billing',
  },
  privacy: {
    id: 'Privasi & Data Akun VZ',
    en: 'VZ Account Privacy & Data',
  },
  account: {
    id: 'Akun VZ',
    en: 'VZ Account',
  },
};

export interface NotificationEmailMessage {
  category: NotificationCategory;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface NotificationEventInput {
  category: NotificationCategory;
  to: string;
  locale?: NotificationLocale;
  displayName?: string;
  username?: string;
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
  details?: Array<{ labelId: string; labelEn: string; value: string }>;
  ctaLabelId?: string;
  ctaLabelEn?: string;
  ctaUrl?: string;
  securityTip?: boolean;
  env?: NotificationSenderEnv;
}

const SIMPLE_EMAIL_RE = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;

export function stripHeaderControlChars(value: string): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim();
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

export function buildNotificationEmail(
  input: NotificationEventInput
): NotificationEmailMessage | null {
  if (!isValidNotificationRecipient(input.to)) return null;

  const locale: NotificationLocale = input.locale === 'en' ? 'en' : 'id';
  const from = resolveNotificationSender(input.category, input.env);
  const to = stripHeaderControlChars(input.to);
  const title = stripHeaderControlChars(locale === 'id' ? input.titleId : input.titleEn);
  const body = (locale === 'id' ? input.bodyId : input.bodyEn).trim();
  const brandLabel = SENDER_DISPLAY_NAMES[input.category][locale];
  const greetingName = stripHeaderControlChars(input.displayName || input.username || '');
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

  const showSecurityTip = input.securityTip ?? input.category === 'security';
  const securityTipText =
    locale === 'id'
      ? 'Jika Anda tidak mengenali aktivitas ini, segera amankan akun Anda di https://myaccount.vz.gay/?section=security dan cabut sesi perangkat yang tidak dikenal.'
      : 'If you do not recognize this activity, secure your account immediately at https://myaccount.vz.gay/?section=security and sign out unrecognized devices.';

  const footerText =
    locale === 'id'
      ? `${brandLabel} · Email otomatis dari ${from}. Jangan balas pesan ini.`
      : `${brandLabel} · Automated message from ${from}. Please do not reply.`;

  const textLines: string[] = [greeting, '', title, '', body];
  if (safeDetails.length > 0) {
    textLines.push('');
    for (const row of safeDetails) {
      textLines.push(`${row.label}: ${row.value}`);
    }
  }
  if (safeCtaUrl && safeCtaLabel) {
    textLines.push('', `${safeCtaLabel}: ${safeCtaUrl}`);
  }
  if (showSecurityTip) {
    textLines.push('', securityTipText);
  }
  textLines.push('', '---', footerText);

  const detailsHtml =
    safeDetails.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;border-collapse:collapse;background:#F8FAFD;border:1px solid #E0E2E0;border-radius:12px;">${safeDetails
          .map(
            (row, idx) =>
              `<tr><td style="padding:10px 14px;font-size:12px;color:#5F6368;${
                idx > 0 ? 'border-top:1px solid #E8EAED;' : ''
              }width:38%;vertical-align:top;">${escapeEmailHtml(
                row.label
              )}</td><td style="padding:10px 14px;font-size:13px;font-weight:500;color:#1F1F1F;${
                idx > 0 ? 'border-top:1px solid #E8EAED;' : ''
              }vertical-align:top;word-break:break-word;">${escapeEmailHtml(row.value)}</td></tr>`
          )
          .join('')}</table>`
      : '';

  const ctaHtml =
    safeCtaUrl && safeCtaLabel
      ? `<div style="margin:20px 0 8px;"><a href="${escapeEmailHtml(
          safeCtaUrl
        )}" style="display:inline-block;padding:10px 20px;background:#0B57D0;color:#FFFFFF;text-decoration:none;border-radius:999px;font-size:14px;font-weight:500;">${escapeEmailHtml(
          safeCtaLabel
        )}</a></div>`
      : '';

  const tipHtml = showSecurityTip
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#FEF7E0;border:1px solid #F6E2A5;border-radius:10px;font-size:12px;line-height:1.55;color:#5C4300;">${escapeEmailHtml(
        securityTipText
      )}</p>`
    : '';

  const safeBodyHtml = escapeEmailHtml(body).replace(/\n/g, '<br/>');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F0F4F9;color:#1F1F1F;"><div style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #E0E2E0;border-radius:16px;padding:28px;"><div style="margin-bottom:14px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#0B57D0;">${escapeEmailHtml(
    brandLabel
  )}</div><h2 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#1F1F1F;">${escapeEmailHtml(
    title
  )}</h2><p style="margin:0 0 10px;font-size:14px;color:#1F1F1F;">${escapeEmailHtml(
    greeting
  )}</p><p style="margin:0;font-size:14px;line-height:1.6;color:#444746;">${safeBodyHtml}</p>${detailsHtml}${ctaHtml}${tipHtml}<hr style="margin:22px 0 14px;border:none;border-top:1px solid #E0E2E0;"/><p style="margin:0;font-size:12px;line-height:1.5;color:#747775;">${escapeEmailHtml(
    footerText
  )}</p></div></body></html>`;

  return {
    category: input.category,
    from,
    to,
    subject: title,
    text: textLines.join('\n'),
    html,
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
  env?: NotificationSenderEnv;
}): NotificationEmailMessage | null {
  const sender = resolveNotificationSender(params.category, params.env);
  return buildNotificationEmail({
    category: params.category,
    to: params.to,
    locale: params.locale,
    displayName: params.displayName,
    username: params.username,
    titleId: `Email uji coba Akun VZ (${sender})`,
    titleEn: `VZ Account test notification (${sender})`,
    bodyId:
      'Email ini memastikan bahwa notifikasi resmi Akun VZ telah aktif dan berhasil terkirim ke alamat email utama Anda.',
    bodyEn:
      'This email confirms that official VZ Account notifications are active and delivering properly to your primary email address.',
    details: [
      { labelId: 'Pengirim resmi', labelEn: 'Official sender', value: sender },
      { labelId: 'Akun', labelEn: 'Account', value: `@${params.username}` },
      { labelId: 'Tujuan', labelEn: 'Recipient', value: params.to },
    ],
    ctaLabelId: 'Buka Pengaturan Akun VZ',
    ctaLabelEn: 'Open VZ Account Settings',
    ctaUrl: 'https://myaccount.vz.gay/?section=data',
    securityTip: false,
    env: params.env,
  });
}
