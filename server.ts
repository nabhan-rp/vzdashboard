import crypto from 'node:crypto';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import {
  buildTotpOtpauthUri,
  evaluatePasswordStrength,
  generateBase32Secret,
  generateNumericOtp,
  generateRecoveryPhrase,
  generateTotpCode,
  isValidExternalEmail,
  validateBirthDate,
  validatePhoneNumber,
  validateUsername,
  verifyTotpCode,
  type AccountType,
  type GenderOption,
  type PhoneChannel,
  type TwoFactorMethodType,
} from './src/lib/authCore';
import {
  ALL_SOCIAL_PROVIDERS,
  AVATAR_MAX_BYTES,
  buildAccountsAuthorizeUrl,
  canClaimPublicSlug,
  canUnlinkSocialProvider,
  detectAvatarMimeAndValidate,
  evaluateVzMailActivationRequest,
  generatePkceVerifier,
  sanitizePublicSlug,
  sanitizePublicUrl,
  validateBillingProfile,
  VZ_ECOSYSTEM_SERVICES,
  type BillingProfileInput,
  type BirthdayDisplayMode,
  type OAuthSocialProvider,
  type ProfileVisibility,
  type SlugTombstoneRecord,
  type SocialProvider,
  type ThemePreference,
} from './src/lib/dashboardCore';
import {
  isValidNotificationCategory,
  renderUnsubscribeHtmlPage,
  resolveNotificationSender,
  resolveNotificationSenderName,
  verifyUnsubscribeToken,
  type NotificationCategory,
} from './src/lib/emailNotifications';
import {
  buildPlatformCatalogPayload,
  type ServiceUserSnapshot,
} from './cloudflare/ecosystemAggregator';

interface AvatarRecord {
  key: string;
  mime: string;
  bytes: Buffer;
}

interface PreviewDashboardState {
  signedIn: boolean;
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
  birthPlace: string;
  birthDate: string;
  gender: GenderOption;
  customGender: string;
  accountType: AccountType;
  avatar: AvatarRecord | null;
  oneTimeUsernameEligible: boolean;
  oneTimeUsernameClaimedAt: string | null;
  preferredLocale: 'id' | 'en';
  preferredTheme: ThemePreference;
  emailPreferences: {
    promo: boolean;
    news: boolean;
  };
  deactivationRequestedAt: string | null;
  passwordHashSalt: string;
  passwordHash: string;
  passwordEnabled: boolean;
  recoveryEmail: string | null;
  recoveryEmailVerified: boolean;
  phoneNumber: string | null;
  phoneChannel: PhoneChannel;
  phoneVerified: boolean;
  totpEnabled: boolean;
  totpSecret: string | null;
  pendingTotpSecret: string | null;
  pendingPhone: { phone: string; channel: PhoneChannel; code: string; expiresAt: number } | null;
  recoveryPhraseEnabled: boolean;
  passkeys: Array<{ id: string; label: string; createdAt: string }>;
  socialProviders: Array<{ provider: SocialProvider; email: string; linkedAt: string }>;
  billing: BillingProfileInput;
  publicProfile: {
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
  };
  devices: Array<{
    id: string;
    deviceName: string;
    deviceType: 'desktop' | 'mobile' | 'tablet';
    browserOs: string;
    locationLabel: string;
    ipMasked: string;
    isCurrent: boolean;
    lastActiveAt: string;
    createdAt: string;
  }>;
  connectedApps: Array<{
    id: string;
    clientId: string;
    appName: string;
    appDomain: string;
    appCategory: 'ecosystem' | 'third_party';
    scopes: string[];
    grantedAt: string;
    lastUsedAt: string;
  }>;
  activityLogs: Array<{
    id: string;
    actionType: string;
    summaryId: string;
    summaryEn: string;
    deviceLabel: string;
    locationLabel: string;
    createdAt: string;
  }>;
  createdAt: string;
}

function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(password, s, 32).toString('hex');
  return { salt: s, hash: h };
}

function createSeededState(): PreviewDashboardState {
  const pw = hashPasswordScrypt('KopiPagi#2026');
  return {
    signedIn: true,
    id: 'vzu_8f4c92a1e7b30d54',
    username: 'nadia.putri',
    vzMail: 'nadia.putri@imy.li',
    vzMailActivated: false,
    vzMailActivatedAt: null,
    primaryEmail: 'nadia.santoso@gmail.com',
    primaryEmailVerified: true,
    displayName: 'Nadia Putri Santoso',
    firstName: 'Nadia',
    middleName: 'Putri',
    lastName: 'Santoso',
    birthPlace: 'Bandung',
    birthDate: '2000-08-15',
    gender: 'female',
    customGender: '',
    accountType: 'personal',
    avatar: null,
    oneTimeUsernameEligible: true,
    oneTimeUsernameClaimedAt: null,
    preferredLocale: 'id',
    preferredTheme: 'light',
    emailPreferences: {
      promo: false,
      news: true,
    },
    deactivationRequestedAt: null,
    passwordHashSalt: pw.salt,
    passwordHash: pw.hash,
    passwordEnabled: true,
    recoveryEmail: 'nadia.backup@outlook.com',
    recoveryEmailVerified: true,
    phoneNumber: '+6281298765432',
    phoneChannel: 'telegram',
    phoneVerified: true,
    totpEnabled: false,
    totpSecret: null,
    pendingTotpSecret: null,
    pendingPhone: null,
    recoveryPhraseEnabled: true,
    passkeys: [
      {
        id: 'pk_macbook_1',
        label: 'MacBook Air M3 — Touch ID',
        createdAt: '2026-11-18T09:15:00.000Z',
      },
    ],
    socialProviders: [
      {
        provider: 'google',
        email: 'nadia.santoso@gmail.com',
        linkedAt: '2026-10-04T06:20:00.000Z',
      },
      {
        provider: 'apple',
        email: 'nadia.santoso@icloud.com',
        linkedAt: '2026-11-02T14:40:00.000Z',
      },
    ],
    billing: {
      companyName: 'Kreasi Nusantara Studio',
      addressLine1: 'Jl. Asia Afrika No. 45',
      addressLine2: 'Lantai 3, Suite 3B',
      city: 'Bandung',
      stateProvince: 'Jawa Barat',
      postalCode: '40111',
      countryCode: 'ID',
      billingPhone: '+6281298765432',
      taxId: '',
      preferredCurrency: 'IDR',
      paperlessReceiptDefault: true,
      autoRenewDefault: true,
    },
    publicProfile: {
      publicSlug: 'nadia.putri',
      visibility: 'public',
      allowSearchIndexing: true,
      allowVerifiedPublicDirectory: true,
      headline: 'Product Designer & Penulis Independen',
      bio: 'Merancang pengalaman digital yang ramah manusia di ekosistem terbuka. Aktif menulis di VZ Journal dan berbagi tautan di VZ Mail.',
      location: 'Bandung, Indonesia',
      websiteUrl: 'https://nadia.imy.li',
      showAvatar: true,
      showBio: true,
      showSocialLinks: true,
      showEcosystemBadges: true,
      showVzMail: false,
      showBirthdayMode: 'day_month',
      socialLinks: [
        { platform: 'website', label: 'Portofolio', url: 'https://nadia.imy.li' },
      ],
      retiredSlugs: [
        {
          slug: 'nadia.santoso26',
          ownerSub: 'vzu_8f4c92a1e7b30d54',
          replacedBySlug: 'nadia.putri',
          reason: 'renamed',
          retiredAt: '2026-11-10T08:00:00.000Z',
        },
      ],
    },
    devices: [
      {
        id: 'dev_current_desktop',
        deviceName: 'MacBook Air M3',
        deviceType: 'desktop',
        browserOs: 'Chrome 131 · macOS Sequoia',
        locationLabel: 'Bandung, Indonesia',
        ipMasked: '103.145.•••.42',
        isCurrent: true,
        lastActiveAt: '2026-12-09T03:45:00.000Z',
        createdAt: '2026-12-01T08:12:00.000Z',
      },
      {
        id: 'dev_mobile_iphone',
        deviceName: 'iPhone 16 Pro',
        deviceType: 'mobile',
        browserOs: 'Safari · iOS 18',
        locationLabel: 'Jakarta, Indonesia',
        ipMasked: '114.122.•••.19',
        isCurrent: false,
        lastActiveAt: '2026-12-08T19:20:00.000Z',
        createdAt: '2026-11-22T12:05:00.000Z',
      },
      {
        id: 'dev_tablet_ipad',
        deviceName: 'iPad Air',
        deviceType: 'tablet',
        browserOs: 'Safari · iPadOS 18',
        locationLabel: 'Bandung, Indonesia',
        ipMasked: '103.145.•••.42',
        isCurrent: false,
        lastActiveAt: '2026-12-05T14:10:00.000Z',
        createdAt: '2026-11-15T10:30:00.000Z',
      },
    ],
    connectedApps: [
      {
        id: 'app_vzmail',
        clientId: 'vzmail',
        appName: 'VZ Mail & Links',
        appDomain: 'mail.vz.gay',
        appCategory: 'ecosystem',
        scopes: ['openid', 'profile', 'email', 'vz.mail'],
        grantedAt: '2026-10-04T06:22:00.000Z',
        lastUsedAt: '2026-12-09T02:15:00.000Z',
      },
      {
        id: 'app_vzmenfess',
        clientId: 'vzmenfess',
        appName: 'VZ Menfess',
        appDomain: 'menfess.vz.gay',
        appCategory: 'ecosystem',
        scopes: ['openid', 'profile', 'email'],
        grantedAt: '2026-10-12T11:05:00.000Z',
        lastUsedAt: '2026-12-08T21:30:00.000Z',
      },
      {
        id: 'app_vzrtc',
        clientId: 'vzrtc',
        appName: 'VZ RTC (Talk, Room & Cast)',
        appDomain: 'rtc.vz.gay',
        appCategory: 'ecosystem',
        scopes: ['openid', 'profile', 'email'],
        grantedAt: '2026-11-01T09:00:00.000Z',
        lastUsedAt: '2026-12-07T16:40:00.000Z',
      },
      {
        id: 'app_3p_marimenulis',
        clientId: 'ext_marimenulis',
        appName: 'MariMenulis Web',
        appDomain: 'marimenulisweb.vercel.app',
        appCategory: 'third_party',
        scopes: ['openid', 'profile'],
        grantedAt: '2026-11-19T13:15:00.000Z',
        lastUsedAt: '2026-12-06T10:12:00.000Z',
      },
      {
        id: 'app_3p_inkframe',
        clientId: 'ext_inkframe',
        appName: 'InkFrame Flipbook',
        appDomain: 'inkframe.kopi.pw',
        appCategory: 'third_party',
        scopes: ['openid', 'profile', 'email'],
        grantedAt: '2026-11-28T07:50:00.000Z',
        lastUsedAt: '2026-12-04T18:05:00.000Z',
      },
    ],
    activityLogs: [
      {
        id: 'act_1',
        actionType: 'sign_in',
        summaryId: 'Masuk ke dasbor Akun VZ',
        summaryEn: 'Signed in to VZ Account dashboard',
        deviceLabel: 'Chrome · macOS Sequoia',
        locationLabel: 'Bandung, Indonesia',
        createdAt: '2026-12-09T03:45:00.000Z',
      },
      {
        id: 'act_2',
        actionType: 'passkey_add',
        summaryId: 'Menambahkan kunci sandi baru (MacBook Air M3)',
        summaryEn: 'Added new passkey (MacBook Air M3)',
        deviceLabel: 'Chrome · macOS Sequoia',
        locationLabel: 'Bandung, Indonesia',
        createdAt: '2026-11-18T09:15:00.000Z',
      },
      {
        id: 'act_3',
        actionType: 'slug_update',
        summaryId: 'Memperbarui slug profil publik ke nadia.putri',
        summaryEn: 'Updated public profile slug to nadia.putri',
        deviceLabel: 'Safari · iOS 18',
        locationLabel: 'Jakarta, Indonesia',
        createdAt: '2026-11-10T08:00:00.000Z',
      },
    ],
    createdAt: '2026-10-04T06:20:00.000Z',
  };
}

function serializeDashboardUser(state: PreviewDashboardState) {
  const enabled2faMethods: TwoFactorMethodType[] = [];
  if (state.totpEnabled) enabled2faMethods.push('totp');
  if (state.recoveryEmailVerified && state.recoveryEmail) enabled2faMethods.push('recovery_email');
  if (state.recoveryPhraseEnabled) enabled2faMethods.push('recovery_phrase');
  if (state.passkeys.length > 0) enabled2faMethods.push('passkey');
  if (state.phoneVerified && state.phoneNumber) enabled2faMethods.push('phone_otp');

  const fullName = [state.firstName, state.middleName, state.lastName].filter(Boolean).join(' ');

  return {
    id: state.id,
    username: state.username,
    vzMail: state.vzMail,
    vzMailActivated: state.vzMailActivated,
    vzMailActivatedAt: state.vzMailActivatedAt,
    primaryEmail: state.primaryEmail,
    primaryEmailVerified: state.primaryEmailVerified,
    displayName: state.displayName || fullName,
    firstName: state.firstName,
    middleName: state.middleName,
    lastName: state.lastName,
    fullName,
    birthPlace: state.birthPlace,
    birthDate: state.birthDate,
    gender: state.gender,
    customGender: state.customGender,
    accountType: state.accountType,
    avatarUrl: state.avatar
      ? `/api/avatar/${encodeURIComponent(state.id)}/${encodeURIComponent(state.avatar.key)}`
      : null,
    oneTimeUsernameEligible: state.oneTimeUsernameEligible,
    oneTimeUsernameClaimedAt: state.oneTimeUsernameClaimedAt,
    preferredLocale: state.preferredLocale,
    preferredTheme: state.preferredTheme,
    emailPreferences: state.emailPreferences,
    deactivationRequestedAt: state.deactivationRequestedAt,
    passwordEnabled: state.passwordEnabled,
    recoveryEmail: state.recoveryEmail,
    recoveryEmailVerified: state.recoveryEmailVerified,
    phoneNumber: state.phoneNumber,
    phoneChannel: state.phoneChannel,
    phoneVerified: state.phoneVerified,
    totpEnabled: state.totpEnabled,
    recoveryPhraseEnabled: state.recoveryPhraseEnabled,
    passkeys: state.passkeys,
    enabled2faMethods,
    socialProviders: state.socialProviders,
    billing: state.billing,
    publicProfile: state.publicProfile,
    devices: state.devices,
    connectedApps: state.connectedApps,
    activityLogs: state.activityLogs,
    createdAt: state.createdAt,
  };
}

function pushActivity(
  state: PreviewDashboardState,
  actionType: string,
  summaryId: string,
  summaryEn: string
) {
  state.activityLogs.unshift({
    id: `act_${crypto.randomBytes(6).toString('hex')}`,
    actionType,
    summaryId,
    summaryEn,
    deviceLabel: 'Chrome · macOS Sequoia',
    locationLabel: 'Bandung, Indonesia',
    createdAt: new Date().toISOString(),
  });
  if (state.activityLogs.length > 30) {
    state.activityLogs.length = 30;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const state = createSeededState();
  const accountsIssuer = (process.env.VZ_ACCOUNTS_ISSUER || 'https://accounts.vz.gay').replace(/\/+$/, '');
  const oidcClientId = process.env.VZ_OIDC_CLIENT_ID || 'vzmyaccount';

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Raw binary upload for Avatar (up to 2 MB + small overhead)
  app.post(
    '/api/dashboard/avatar',
    express.raw({ type: '*/*', limit: '2500kb' }),
    (req, res) => {
      if (!state.signedIn) {
        res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (rawBuf.byteLength > AVATAR_MAX_BYTES) {
        res.status(413).json({ ok: false, error: 'AVATAR_TOO_LARGE' });
        return;
      }
      const check = detectAvatarMimeAndValidate(new Uint8Array(rawBuf));
      if (!check.valid || !check.mime) {
        res.status(400).json({ ok: false, error: check.reason || 'AVATAR_UNSUPPORTED_FORMAT' });
        return;
      }
      const ext = check.mime.split('/')[1];
      const key = `${crypto.randomBytes(10).toString('hex')}.${ext}`;
      state.avatar = { key, mime: check.mime, bytes: rawBuf };
      pushActivity(state, 'avatar_update', 'Memperbarui foto profil', 'Updated profile picture');
      res.json({
        ok: true,
        avatarUrl: `/api/avatar/${encodeURIComponent(state.id)}/${encodeURIComponent(key)}`,
        user: serializeDashboardUser(state),
      });
    }
  );

  app.get('/api/avatar/:sub/:key', (req, res) => {
    if (!state.avatar || req.params.sub !== state.id || req.params.key !== state.avatar.key) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', state.avatar.mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.send(state.avatar.bytes);
  });

  app.use(express.json({ limit: '512kb' }));

  // OIDC PKCE authorize URL endpoint
  app.get('/api/auth/login-url', async (req, res) => {
    const redirectUri = `${req.protocol}://${req.get('host')}/auth/callback`;
    const authorizeUrl = await buildAccountsAuthorizeUrl({
      accountsOrigin: accountsIssuer,
      clientId: oidcClientId,
      redirectUri,
      state: crypto.randomBytes(16).toString('hex'),
      codeVerifier: generatePkceVerifier(64),
      nonce: crypto.randomBytes(12).toString('hex'),
    });
    res.json({ ok: true, authorizeUrl, previewMode: true });
  });

  // Local preview sign-in restoration after clicking Sign out
  app.post('/api/auth/preview-signin', (_req, res) => {
    state.signedIn = true;
    pushActivity(state, 'sign_in', 'Masuk kembali ke dasbor Akun VZ', 'Signed back in to VZ Account dashboard');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.get('/api/dashboard/me', (_req, res) => {
    if (!state.signedIn) {
      res.json({
        authenticated: false,
        previewMode: true,
        accountsUrl: accountsIssuer,
        oidcClientId,
        user: null,
      });
      return;
    }
    res.json({
      authenticated: true,
      previewMode: true,
      accountsUrl: accountsIssuer,
      oidcClientId,
      user: serializeDashboardUser(state),
    });
  });

  // Public VZ Platform & VZ Devs Catalog Endpoint
  app.get('/api/v1/platform/catalog', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json(buildPlatformCatalogPayload());
  });

  app.post('/api/dashboard/logout', (_req, res) => {
    state.signedIn = false;
    res.json({ ok: true });
  });

  // Require signed-in state for all mutations below
  app.use('/api/dashboard', (req, res, next) => {
    if (!state.signedIn) {
      res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
      return;
    }
    next();
  });

  app.delete('/api/dashboard/avatar', (_req, res) => {
    state.avatar = null;
    pushActivity(state, 'avatar_remove', 'Menghapus foto profil', 'Removed profile picture');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.patch('/api/dashboard/profile', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const firstName = String(body.firstName ?? '').trim().slice(0, 64);
    if (!firstName) {
      res.status(400).json({ ok: false, error: 'FIRST_NAME_REQUIRED' });
      return;
    }
    const middleName = String(body.middleName ?? '').trim().slice(0, 64);
    const lastName = String(body.lastName ?? '').trim().slice(0, 64);
    const displayName =
      String(body.displayName ?? '').trim().slice(0, 80) ||
      [firstName, middleName, lastName].filter(Boolean).join(' ');
    const birthPlace = String(body.birthPlace ?? '').trim().slice(0, 80);

    let birthDate = String(body.birthDate ?? state.birthDate).trim();
    if (birthDate) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
      if (!m) {
        res.status(400).json({ ok: false, error: 'INVALID_DATE' });
        return;
      }
      const check = validateBirthDate(Number(m[3]), Number(m[2]), Number(m[1]));
      if (!check.valid) {
        res.status(400).json({ ok: false, error: check.reason });
        return;
      }
      birthDate = check.isoDate;
    }

    const gender: GenderOption =
      body.gender === 'female' || body.gender === 'male' || body.gender === 'custom'
        ? body.gender
        : 'prefer_not_to_say';
    const customGender = gender === 'custom' ? String(body.customGender ?? '').trim().slice(0, 64) : '';
    const accountType: AccountType =
      body.accountType === 'organization' || body.accountType === 'business'
        ? body.accountType
        : 'personal';

    state.firstName = firstName;
    state.middleName = middleName;
    state.lastName = lastName;
    state.displayName = displayName;
    state.birthPlace = birthPlace;
    state.birthDate = birthDate;
    state.gender = gender;
    state.customGender = customGender;
    state.accountType = accountType;

    pushActivity(state, 'profile_update', 'Memperbarui info pribadi', 'Updated personal info');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/username/claim', (req, res) => {
    if (!state.oneTimeUsernameEligible) {
      res.status(400).json({ ok: false, error: 'USERNAME_CLAIM_NOT_ELIGIBLE' });
      return;
    }
    const candidate = String((req.body as { username?: string }).username ?? '');
    const check = validateUsername(candidate);
    if (!check.valid) {
      res.status(400).json({ ok: false, error: check.reason || 'INVALID_CHARS' });
      return;
    }
    const retiredHit = state.publicProfile.retiredSlugs.find((r) => r.slug === check.normalized);
    if (retiredHit) {
      res.status(409).json({ ok: false, error: 'SLUG_RETIRED' });
      return;
    }
    const oldUsername = state.username;
    if (check.normalized !== oldUsername) {
      state.publicProfile.retiredSlugs.unshift({
        slug: oldUsername,
        ownerSub: state.id,
        replacedBySlug: check.normalized,
        reason: 'username_claimed',
        retiredAt: new Date().toISOString(),
      });
    }
    state.username = check.normalized;
    state.vzMail = check.vzMail;
    state.oneTimeUsernameEligible = false;
    state.oneTimeUsernameClaimedAt = new Date().toISOString();
    pushActivity(
      state,
      'username_claim',
      `Mengklaim nama pengguna permanen @${check.normalized}`,
      `Claimed permanent username @${check.normalized}`
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/vzmail/activate', (req, res) => {
    const body = req.body as { acceptTerms?: boolean };
    const decision = evaluateVzMailActivationRequest({
      alreadyActivated: state.vzMailActivated,
      acceptTerms: body.acceptTerms === true,
    });
    if (!decision.allowed) {
      res.status(400).json({ ok: false, error: decision.reason || 'VZMAIL_CONSENT_REQUIRED' });
      return;
    }
    if (!state.vzMailActivated) {
      state.vzMailActivated = true;
      state.vzMailActivatedAt = new Date().toISOString();
      pushActivity(
        state,
        'vzmail_activate',
        `Mengaktifkan kotak masuk VZ Mail (${state.vzMail})`,
        `Activated VZ Mail inbox (${state.vzMail})`
      );
    }
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.put('/api/dashboard/billing', (req, res) => {
    const check = validateBillingProfile(req.body as Partial<BillingProfileInput>);
    if (!check.valid) {
      const firstErr = Object.values(check.errors)[0] || 'DEFAULT';
      res.status(400).json({ ok: false, error: firstErr, fieldErrors: check.errors });
      return;
    }
    state.billing = check.sanitized;
    pushActivity(
      state,
      'billing_update',
      'Memperbarui profil penagihan & pembayaran (VZ Pay)',
      'Updated VZ Pay billing & payment profile'
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Read-Only Unified Ecosystem Services Overview (scoped strictly to authenticated user)
  app.get('/api/dashboard/services/overview', (_req, res) => {
    const seededMap: Record<string, Omit<ServiceUserSnapshot, 'serviceId'>> = {
      mail: state.vzMailActivated
        ? {
            connected: true,
            hasActivity: true,
            summaryId: `Kotak surat aktif: ${state.vzMail} · 2 pesan belum dibaca`,
            summaryEn: `Active inbox: ${state.vzMail} · 2 unread messages`,
            highlights: [
              { labelId: 'Alamat surat', labelEn: 'Mailbox', value: state.vzMail },
              { labelId: 'Status aktivasi', labelEn: 'Activation status', value: 'Aktif' },
              { labelId: 'Pesan belum dibaca', labelEn: 'Unread messages', value: '2' },
            ],
            lastActivityAt: state.vzMailActivatedAt || '2026-12-09T02:15:00.000Z',
          }
        : {
            connected: true,
            hasActivity: false,
            summaryId: `${state.vzMail} sudah di-reserve · Belum diaktifkan (Opt-in di Info Pribadi atau VZ Mail)`,
            summaryEn: `${state.vzMail} is reserved for you · Not yet activated (Opt-in required)`,
            highlights: [
              { labelId: 'Alamat dicadangkan', labelEn: 'Reserved address', value: state.vzMail },
              { labelId: 'Status aktivasi', labelEn: 'Activation status', value: 'Belum diaktifkan' },
            ],
            lastActivityAt: null,
          },
      links: {
        connected: true,
        hasActivity: true,
        summaryId: '3 halaman bio aktif · 14 tautan pendek imy.li',
        summaryEn: '3 active bio pages · 14 imy.li short links',
        highlights: [
          { labelId: 'Halaman bio', labelEn: 'Bio pages', value: '3' },
          { labelId: 'Tautan pendek', labelEn: 'Short links', value: '14' },
        ],
        items: [
          {
            id: 'bio_nadia',
            title: 'imy.li/nadia',
            subtitle: 'Halaman bio utama · 412 kunjungan',
            badge: 'Bio',
            url: 'https://links.vz.gay',
            updatedAt: '2026-12-08T22:10:00.000Z',
          },
          {
            id: 'short_portofolio',
            title: 'imy.li/karya-2026',
            subtitle: 'Tautan singkat · 89 klik',
            badge: 'Tautan',
            url: 'https://links.vz.gay',
            updatedAt: '2026-12-06T14:20:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-08T22:10:00.000Z',
      },
      desk: {
        connected: true,
        hasActivity: true,
        summaryId: '12 dokumen tersimpan · 2 formulir aktif · 4 publikasi',
        summaryEn: '12 saved documents · 2 active forms · 4 publications',
        highlights: [
          { labelId: 'Dokumen & lembar kerja', labelEn: 'Docs & sheets', value: '12' },
          { labelId: 'Formulir aktif', labelEn: 'Active forms', value: '2' },
          { labelId: 'Publikasi berbagi', labelEn: 'Shared publications', value: '4' },
        ],
        items: [
          {
            id: 'desk_doc_1',
            title: 'Rencana Produk & Riset Q4 2026',
            subtitle: 'docs.vz.gay · Privat',
            badge: 'Docs',
            url: 'https://docs.vz.gay',
            updatedAt: '2026-12-08T18:30:00.000Z',
          },
          {
            id: 'desk_sheet_1',
            title: 'Anggaran Operasional Studio',
            subtitle: 'sheets.vz.gay · Dibagikan ke 2 orang',
            badge: 'Sheets',
            url: 'https://sheets.vz.gay',
            updatedAt: '2026-12-07T15:10:00.000Z',
          },
          {
            id: 'desk_form_1',
            title: 'Formulir Umpan Balik Komunitas',
            subtitle: 'forms.vz.gay · 38 tanggapan',
            badge: 'Forms',
            url: 'https://forms.vz.gay',
            updatedAt: '2026-12-05T11:00:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-08T18:30:00.000Z',
      },
      'realtime-comm-group': {
        connected: true,
        hasActivity: true,
        summaryId: '4 sesi VZ Room terakhir · 1 tautan VZ Cast aktif',
        summaryEn: '4 recent VZ Room sessions · 1 active VZ Cast link',
        highlights: [
          { labelId: 'Ruang rapat', labelEn: 'Recent rooms', value: '4' },
          { labelId: 'Tautan Cast', labelEn: 'Cast links', value: '1' },
        ],
        items: [
          {
            id: 'rtc_room_1',
            title: 'Diskusi Desain Mingguan',
            subtitle: 'room.vz.gay · 4 peserta',
            badge: 'Room',
            url: 'https://room.vz.gay',
            updatedAt: '2026-12-07T16:40:00.000Z',
          },
          {
            id: 'rtc_cast_1',
            title: 'Obrolan Kreatif Episode 12',
            subtitle: 'cast.vz.gay · Tautan aktif',
            badge: 'Cast',
            url: 'https://cast.vz.gay',
            updatedAt: '2026-12-04T19:00:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-07T16:40:00.000Z',
      },
      files: {
        connected: true,
        hasActivity: true,
        summaryId: '3 berkas aktif di brankas · 48 MB terpakai',
        summaryEn: '3 active vault files · 48 MB used',
        highlights: [
          { labelId: 'Berkas aktif', labelEn: 'Active files', value: '3' },
          { labelId: 'Ruang terpakai', labelEn: 'Storage used', value: '48 MB' },
        ],
        items: [
          {
            id: 'file_1',
            title: 'Brand-Kit-2026.zip',
            subtitle: '24,6 MB · Brankas pribadi',
            badge: 'ZIP',
            url: 'https://files.vz.gay',
            updatedAt: '2026-12-06T11:20:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-06T11:20:00.000Z',
      },
      convert: {
        connected: true,
        hasActivity: true,
        summaryId: '7 konversi berkas selesai bulan ini',
        summaryEn: '7 file conversions completed this month',
        highlights: [{ labelId: 'Konversi bulan ini', labelEn: 'This month', value: '7' }],
        lastActivityAt: '2026-12-05T09:10:00.000Z',
      },
      builder: {
        connected: true,
        hasActivity: true,
        summaryId: '2 situs web aktif terpublikasi di VZ Builder',
        summaryEn: '2 active websites published on VZ Builder',
        highlights: [
          { labelId: 'Situs aktif', labelEn: 'Active sites', value: '2' },
          { labelId: 'Aset media', labelEn: 'Media assets', value: '18' },
        ],
        items: [
          {
            id: 'site_1',
            title: 'Kreasi Nusantara Studio',
            subtitle: 'builder.vz.gay · Terpublikasi',
            badge: 'Situs',
            url: 'https://builder.vz.gay',
            updatedAt: '2026-12-07T20:15:00.000Z',
          },
          {
            id: 'site_2',
            title: 'Portofolio Editorial Nadia',
            subtitle: 'builder.vz.gay · Terpublikasi',
            badge: 'Situs',
            url: 'https://builder.vz.gay',
            updatedAt: '2026-12-02T10:05:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-07T20:15:00.000Z',
      },
      'go-blog': {
        connected: true,
        hasActivity: true,
        summaryId: '5 artikel terbit · 1 draf terjadwal di Go-Blog',
        summaryEn: '5 published posts · 1 scheduled draft on Go-Blog',
        highlights: [
          { labelId: 'Artikel terbit', labelEn: 'Published posts', value: '5' },
          { labelId: 'Draf terjadwal', labelEn: 'Scheduled drafts', value: '1' },
        ],
        lastActivityAt: '2026-12-07T12:00:00.000Z',
      },
      business: {
        connected: true,
        hasActivity: true,
        summaryId: '1 etalase studio · 6 produk digital aktif',
        summaryEn: '1 studio storefront · 6 active digital products',
        highlights: [
          { labelId: 'Etalase aktif', labelEn: 'Storefronts', value: '1' },
          { labelId: 'Produk katalog', labelEn: 'Catalog items', value: '6' },
        ],
        lastActivityAt: '2026-12-05T15:30:00.000Z',
      },
      library: {
        connected: true,
        hasActivity: true,
        summaryId: '14 koleksi tersimpan lintas buku, komik, manga & sains',
        summaryEn: '14 saved items across books, comics, manga & science',
        highlights: [
          { labelId: 'Total markah', labelEn: 'Total bookmarks', value: '14' },
          { labelId: 'Rak terbaru', labelEn: 'Latest shelf', value: 'Desain & Sains' },
        ],
        items: [
          {
            id: 'lib_1',
            title: 'Tipografi Antarmuka Modern',
            subtitle: 'books.vz.gay · Progres 72%',
            badge: 'Buku',
            url: 'https://books.vz.gay',
            updatedAt: '2026-12-08T14:05:00.000Z',
          },
          {
            id: 'lib_2',
            title: 'Pengantar Komputasi Terdistribusi',
            subtitle: 'science.vz.gay · Disimpan',
            badge: 'Sains',
            url: 'https://science.vz.gay',
            updatedAt: '2026-12-05T11:45:00.000Z',
          },
        ],
        lastActivityAt: '2026-12-08T14:05:00.000Z',
      },
      books: {
        connected: true,
        hasActivity: true,
        summaryId: '4 buku EPUB sedang dibaca · progres 68%',
        summaryEn: '4 EPUB books in progress · 68% read',
        highlights: [
          { labelId: 'Buku di rak', labelEn: 'Books on shelf', value: '4' },
          { labelId: 'Selesai dibaca', labelEn: 'Finished', value: '2' },
        ],
        lastActivityAt: '2026-12-08T13:20:00.000Z',
      },
      comic: {
        connected: true,
        hasActivity: true,
        summaryId: '3 seri komik favorit tersimpan',
        summaryEn: '3 favorite comic series saved',
        highlights: [{ labelId: 'Seri komik', labelEn: 'Comic series', value: '3' }],
        lastActivityAt: '2026-12-06T19:00:00.000Z',
      },
      manga: {
        connected: true,
        hasActivity: true,
        summaryId: '4 seri manga diikuti · bab terbaru ditandai',
        summaryEn: '4 followed manga series · latest chapter bookmarked',
        highlights: [{ labelId: 'Seri diikuti', labelEn: 'Followed series', value: '4' }],
        lastActivityAt: '2026-12-07T23:10:00.000Z',
      },
      'science-knowledge': {
        connected: true,
        hasActivity: true,
        summaryId: '3 monograf riset & dataset tersimpan',
        summaryEn: '3 research monographs & datasets saved',
        highlights: [{ labelId: 'Artikel sains', labelEn: 'Science items', value: '3' }],
        lastActivityAt: '2026-12-05T11:45:00.000Z',
      },
      journal: {
        connected: true,
        hasActivity: true,
        summaryId: '2 draf naskah tersimpan di rak jurnal',
        summaryEn: '2 manuscript drafts saved on journal shelf',
        highlights: [{ labelId: 'Draf naskah', labelEn: 'Manuscript drafts', value: '2' }],
        lastActivityAt: '2026-12-04T10:00:00.000Z',
      },
      green: {
        connected: true,
        hasActivity: true,
        summaryId: '3 aksi hijau diikuti · 12,4 kg CO₂ tercatat',
        summaryEn: '3 green actions joined · 12.4 kg CO₂ logged',
        highlights: [
          { labelId: 'Aksi diikuti', labelEn: 'Actions joined', value: '3' },
          { labelId: 'Catatan karbon', labelEn: 'Carbon logged', value: '12,4 kg' },
        ],
        lastActivityAt: '2026-12-03T07:45:00.000Z',
      },
      fit: {
        connected: true,
        hasActivity: true,
        summaryId: '5 sesi latihan pekan ini · target 6 hari beruntun',
        summaryEn: '5 workouts this week · 6-day active streak',
        highlights: [
          { labelId: 'Sesi pekan ini', labelEn: 'Sessions this week', value: '5' },
          { labelId: 'Rangkaian aktif', labelEn: 'Active streak', value: '6 hari' },
        ],
        lastActivityAt: '2026-12-09T00:30:00.000Z',
      },
      health: {
        connected: true,
        hasActivity: true,
        summaryId: '3 artikel kesehatan disimpan · lokasi Bandung terpantau',
        summaryEn: '3 saved health articles · Bandung air monitor active',
        highlights: [{ labelId: 'Catatan kesehatan', labelEn: 'Health bookmarks', value: '3' }],
        lastActivityAt: '2026-12-08T08:00:00.000Z',
      },
      app: {
        connected: true,
        hasActivity: true,
        summaryId: '4 aplikasi web tersimpan di koleksi cepat Anda',
        summaryEn: '4 web apps pinned to your quick collection',
        highlights: [{ labelId: 'Aplikasi tersimpan', labelEn: 'Saved apps', value: '4' }],
        lastActivityAt: '2026-12-06T15:20:00.000Z',
      },
      play: {
        connected: true,
        hasActivity: true,
        summaryId: '3 aplikasi mini & gim dimainkan bulan ini',
        summaryEn: '3 mini-apps & games played this month',
        highlights: [{ labelId: 'Aktivitas Play', labelEn: 'Play history', value: '3' }],
        lastActivityAt: '2026-12-06T20:10:00.000Z',
      },
      games: {
        connected: true,
        hasActivity: true,
        summaryId: '6 gim favorit · skor tertinggi 1.420',
        summaryEn: '6 favorite games · best score 1,420',
        highlights: [
          { labelId: 'Gim favorit', labelEn: 'Favorite games', value: '6' },
          { labelId: 'Skor tertinggi', labelEn: 'High score', value: '1.420' },
        ],
        lastActivityAt: '2026-12-06T22:10:00.000Z',
      },
      menfess: {
        connected: true,
        hasActivity: true,
        summaryId: `Handle @${state.username} · 8 pesan masuk`,
        summaryEn: `Handle @${state.username} · 8 inbox messages`,
        highlights: [
          { labelId: 'Handle Menfess', labelEn: 'Menfess handle', value: `@${state.username}` },
          { labelId: 'Kotak tanya-jawab', labelEn: 'Q&A inbox', value: '8' },
        ],
        lastActivityAt: '2026-12-08T21:30:00.000Z',
      },
      forum: {
        connected: true,
        hasActivity: true,
        summaryId: '4 topik diskusi · 11 balasan komunitas',
        summaryEn: '4 discussion threads · 11 community replies',
        highlights: [
          { labelId: 'Topik', labelEn: 'Threads', value: '4' },
          { labelId: 'Balasan', labelEn: 'Replies', value: '11' },
        ],
        lastActivityAt: '2026-12-02T15:00:00.000Z',
      },
      codeplace: {
        connected: true,
        hasActivity: true,
        summaryId: '1 proyek sumber terbuka terkirim',
        summaryEn: '1 open-source project submitted',
        highlights: [{ labelId: 'Kiriman proyek', labelEn: 'Submissions', value: '1' }],
        lastActivityAt: '2026-11-29T12:00:00.000Z',
      },
      profile: {
        connected: true,
        hasActivity: true,
        summaryId: `profile.vz.gay/${state.publicProfile.publicSlug}`,
        summaryEn: `profile.vz.gay/${state.publicProfile.publicSlug}`,
        highlights: [
          {
            labelId: 'Tautan publik',
            labelEn: 'Public link',
            value: `profile.vz.gay/${state.publicProfile.publicSlug}`,
          },
          {
            labelId: 'Visibilitas',
            labelEn: 'Visibility',
            value: state.publicProfile.visibility,
          },
        ],
        lastActivityAt: '2026-12-08T10:00:00.000Z',
      },
      pay: {
        connected: true,
        hasActivity: Boolean(state.billing.city),
        summaryId: state.billing.city
          ? `Alamat penagihan siap (${state.billing.city} · ${state.billing.preferredCurrency})`
          : 'Lengkapi profil penagihan Anda di Info pribadi',
        summaryEn: state.billing.city
          ? `Billing profile ready (${state.billing.city} · ${state.billing.preferredCurrency})`
          : 'Complete your billing profile in Personal info',
        highlights: [
          { labelId: 'Kota penagihan', labelEn: 'Billing city', value: state.billing.city || '—' },
          { labelId: 'Mata uang', labelEn: 'Currency', value: state.billing.preferredCurrency },
        ],
        lastActivityAt: null,
      },
      wonderplace: {
        connected: false,
        hasActivity: false,
        summaryId: 'Portal hosting eksternal · buka langsung untuk mengelola akun',
        summaryEn: 'External hosting portal · open directly to manage your account',
        highlights: [],
        lastActivityAt: null,
      },
    };

    const snapshots: ServiceUserSnapshot[] = VZ_ECOSYSTEM_SERVICES.map((svc) => {
      const seeded = seededMap[svc.id];
      if (seeded) return { serviceId: svc.id, ...seeded };
      const isLive = svc.status === 'live' || Boolean(svc.liveChildren && svc.liveChildren.length > 0);
      if (svc.accountScope === 'public') {
        return {
          serviceId: svc.id,
          connected: false,
          hasActivity: false,
          summaryId: isLive
            ? 'Akses publik terbuka · tidak memerlukan data akun pribadi'
            : 'Layanan publik dalam pengembangan',
          summaryEn: isLive
            ? 'Open public access · no personal account data required'
            : 'Public service in development',
          highlights: [],
          lastActivityAt: null,
        };
      }
      if (svc.accountScope === 'showcase') {
        return {
          serviceId: svc.id,
          connected: false,
          hasActivity: false,
          summaryId: 'Aplikasi showcase aktif ekosistem VZ · buka langsung',
          summaryEn: 'Live VZ ecosystem showcase app · open directly',
          highlights: [],
          lastActivityAt: null,
        };
      }
      return {
        serviceId: svc.id,
        connected: isLive,
        hasActivity: false,
        summaryId: isLive
          ? 'Terhubung dengan Akun VZ Anda'
          : 'Dalam pengembangan & persiapan integrasi',
        summaryEn: isLive
          ? 'Available with your VZ Account'
          : 'In development & integration preparation',
        highlights: [],
        lastActivityAt: null,
      };
    });

    res.json({
      ok: true,
      refreshedAt: new Date().toISOString(),
      snapshots,
    });
  });

  app.patch('/api/dashboard/public-profile', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const candidateSlug = String(body.publicSlug ?? state.publicProfile.publicSlug);
    const normCandidate = sanitizePublicSlug(candidateSlug);
    const tombstone = state.publicProfile.retiredSlugs.find((t) => t.slug === normCandidate) ?? null;

    const slugCheck = canClaimPublicSlug({
      candidateSlug,
      actorSub: state.id,
      currentSlug: state.publicProfile.publicSlug,
      tombstone,
    });
    if (!slugCheck.allowed) {
      res.status(400).json({ ok: false, error: slugCheck.reason || 'INVALID_CHARS' });
      return;
    }

    const urlCheck = sanitizePublicUrl(body.websiteUrl);
    if (!urlCheck.valid) {
      res.status(400).json({ ok: false, error: 'INVALID_URL' });
      return;
    }

    if (slugCheck.normalized !== sanitizePublicSlug(state.publicProfile.publicSlug)) {
      state.publicProfile.retiredSlugs.unshift({
        slug: sanitizePublicSlug(state.publicProfile.publicSlug),
        ownerSub: state.id,
        replacedBySlug: slugCheck.normalized,
        reason: 'renamed',
        retiredAt: new Date().toISOString(),
      });
    }

    state.publicProfile = {
      ...state.publicProfile,
      publicSlug: slugCheck.normalized,
      visibility:
        body.visibility === 'unlisted' || body.visibility === 'private' ? body.visibility : 'public',
      allowSearchIndexing: Boolean(body.allowSearchIndexing),
      allowVerifiedPublicDirectory: Boolean(body.allowVerifiedPublicDirectory),
      headline: String(body.headline ?? '').trim().slice(0, 100),
      bio: String(body.bio ?? '').trim().slice(0, 280),
      location: String(body.location ?? '').trim().slice(0, 80),
      websiteUrl: urlCheck.url,
      showAvatar: body.showAvatar !== false,
      showBio: body.showBio !== false,
      showSocialLinks: body.showSocialLinks !== false,
      showEcosystemBadges: body.showEcosystemBadges !== false,
      showVzMail: Boolean(body.showVzMail),
      showBirthdayMode:
        body.showBirthdayMode === 'day_month' || body.showBirthdayMode === 'full'
          ? body.showBirthdayMode
          : 'hidden',
    };

    pushActivity(
      state,
      'privacy_update',
      `Memperbarui pengaturan privasi & profil publik (profile.vz.gay/${slugCheck.normalized})`,
      `Updated public profile & privacy settings (profile.vz.gay/${slugCheck.normalized})`
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Security & 2FA Controls (mirrors Service Binding RPC to accounts.vz.gay)
  app.post('/api/dashboard/security/password-toggle', (req, res) => {
    const enabled = Boolean((req.body as { enabled?: boolean }).enabled);
    if (!enabled && !state.primaryEmailVerified && state.passkeys.length === 0) {
      res.status(400).json({ ok: false, error: 'NEED_ALTERNATIVE_SIGNIN' });
      return;
    }
    state.passwordEnabled = enabled;
    pushActivity(
      state,
      'password_toggle',
      enabled ? 'Mengaktifkan login dengan kata sandi' : 'Menonaktifkan kata sandi (mode masuk tanpa sandi)',
      enabled ? 'Enabled password sign-in' : 'Disabled password sign-in (passwordless mode)'
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/password-change', (req, res) => {
    const body = req.body as { currentPassword?: string; newPassword?: string };
    const currentCheck = hashPasswordScrypt(body.currentPassword || '', state.passwordHashSalt);
    if (currentCheck.hash !== state.passwordHash) {
      res.status(400).json({ ok: false, error: 'INVALID_CURRENT_PASSWORD' });
      return;
    }
    if (!evaluatePasswordStrength(body.newPassword || '').valid) {
      res.status(400).json({ ok: false, error: 'WEAK_PASSWORD' });
      return;
    }
    const nextPw = hashPasswordScrypt(body.newPassword!);
    state.passwordHashSalt = nextPw.salt;
    state.passwordHash = nextPw.hash;
    state.passwordEnabled = true;
    pushActivity(state, 'password_change', 'Mengubah kata sandi Akun VZ', 'Changed VZ Account password');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/totp/setup', async (_req, res) => {
    const secret = generateBase32Secret(20);
    state.pendingTotpSecret = secret;
    const otpauthUri = buildTotpOtpauthUri({ accountLabel: state.vzMail, secret });
    const previewCode = await generateTotpCode(secret);
    res.json({ ok: true, secret, otpauthUri, previewCode });
  });

  app.post('/api/dashboard/security/totp/confirm', async (req, res) => {
    const code = String((req.body as { code?: string }).code ?? '').trim();
    if (!state.pendingTotpSecret) {
      res.status(400).json({ ok: false, error: 'SETUP_EXPIRED' });
      return;
    }
    const ok = await verifyTotpCode(state.pendingTotpSecret, code);
    if (!ok) {
      res.status(400).json({ ok: false, error: 'INVALID_CODE' });
      return;
    }
    state.totpSecret = state.pendingTotpSecret;
    state.pendingTotpSecret = null;
    state.totpEnabled = true;
    pushActivity(state, 'totp_enable', 'Mengaktifkan Aplikasi Authenticator (2FA)', 'Enabled Authenticator App (2FA)');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.delete('/api/dashboard/security/totp', (_req, res) => {
    state.totpEnabled = false;
    state.totpSecret = null;
    pushActivity(state, 'totp_disable', 'Menonaktifkan Aplikasi Authenticator', 'Disabled Authenticator App');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/recovery-email', (req, res) => {
    const body = req.body as { email?: string; enabled?: boolean };
    if (body.enabled === false) {
      state.recoveryEmail = null;
      state.recoveryEmailVerified = false;
      pushActivity(state, 'rec_email_remove', 'Menghapus email pemulihan', 'Removed recovery email');
      res.json({ ok: true, user: serializeDashboardUser(state) });
      return;
    }
    const check = isValidExternalEmail(body.email);
    if (!check.valid) {
      res.status(400).json({ ok: false, error: 'INVALID_EMAIL' });
      return;
    }
    state.recoveryEmail = check.normalized;
    state.recoveryEmailVerified = true;
    pushActivity(state, 'rec_email_update', `Menetapkan email pemulihan ${check.normalized}`, `Set recovery email to ${check.normalized}`);
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/recovery-phrase', (_req, res) => {
    const words = generateRecoveryPhrase();
    state.recoveryPhraseEnabled = true;
    pushActivity(state, 'phrase_regen', 'Membuat ulang 12 kata pemulihan', 'Regenerated 12-word recovery phrase');
    res.json({ ok: true, words, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/passkey', (req, res) => {
    const label = String((req.body as { label?: string }).label ?? '').trim().slice(0, 64) || 'Perangkat Ini';
    state.passkeys.push({
      id: `pk_${crypto.randomBytes(6).toString('hex')}`,
      label,
      createdAt: new Date().toISOString(),
    });
    pushActivity(state, 'passkey_add', `Menambahkan kunci sandi (${label})`, `Added passkey (${label})`);
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.delete('/api/dashboard/security/passkey/:id', (req, res) => {
    state.passkeys = state.passkeys.filter((p) => p.id !== req.params.id);
    pushActivity(state, 'passkey_remove', 'Menghapus kunci sandi perangkat', 'Removed device passkey');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/security/phone/send', (req, res) => {
    const body = req.body as { phone?: string; channel?: PhoneChannel };
    const phoneCheck = validatePhoneNumber(body.phone ?? '');
    if (!phoneCheck.valid) {
      res.status(400).json({ ok: false, error: 'INVALID_PHONE' });
      return;
    }
    const channel: PhoneChannel =
      body.channel === 'whatsapp' || body.channel === 'sms' ? body.channel : 'telegram';
    const code = generateNumericOtp(6);
    state.pendingPhone = {
      phone: phoneCheck.normalized,
      channel,
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    res.json({ ok: true, previewCode: code });
  });

  app.post('/api/dashboard/security/phone/confirm', (req, res) => {
    const code = String((req.body as { code?: string }).code ?? '').trim();
    if (!state.pendingPhone || state.pendingPhone.expiresAt < Date.now()) {
      res.status(400).json({ ok: false, error: 'SETUP_EXPIRED' });
      return;
    }
    if (state.pendingPhone.code !== code) {
      res.status(400).json({ ok: false, error: 'INVALID_CODE' });
      return;
    }
    state.phoneNumber = state.pendingPhone.phone;
    state.phoneChannel = state.pendingPhone.channel;
    state.phoneVerified = true;
    state.pendingPhone = null;
    pushActivity(
      state,
      'phone_verify',
      `Memverifikasi nomor telepon (${state.phoneChannel.toUpperCase()})`,
      `Verified phone number (${state.phoneChannel.toUpperCase()})`
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.delete('/api/dashboard/security/phone', (_req, res) => {
    state.phoneNumber = null;
    state.phoneVerified = false;
    pushActivity(state, 'phone_remove', 'Menghapus nomor telepon verifikasi', 'Removed verification phone number');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Social Account OAuth Availability Config & Bind / Unlink
  app.get('/api/dashboard/social/config', (_req, res) => {
    res.json({
      ok: true,
      accountsUrl: accountsIssuer,
      previewMode: true,
      providers: {
        google: true,
        apple: true,
        microsoft: true,
        facebook: true,
        x: true,
        github: true,
        tiktok: false,
        amazon: false,
        yahoo: false,
        linkedin: true,
        line: false,
        vk: false,
        yandex: false,
      },
    });
  });

  app.post('/api/dashboard/social/link', (req, res) => {
    const body = req.body as { provider?: string; email?: string };
    const provider = String(body.provider ?? '') as OAuthSocialProvider;
    if (!ALL_SOCIAL_PROVIDERS.includes(provider)) {
      res.status(400).json({ ok: false, error: 'DEFAULT' });
      return;
    }
    const email = String(body.email ?? state.primaryEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ ok: false, error: 'INVALID_EMAIL' });
      return;
    }
    if (!state.socialProviders.some((s) => s.provider === provider)) {
      state.socialProviders.push({
        provider,
        email,
        linkedAt: new Date().toISOString(),
      });
      pushActivity(state, 'social_link', `Menautkan akun ${provider}`, `Linked ${provider} account`);
    }
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.delete('/api/dashboard/social/:provider', (req, res) => {
    const provider = req.params.provider as SocialProvider;
    const guard = canUnlinkSocialProvider({
      passwordEnabled: state.passwordEnabled,
      primaryEmailVerified: state.primaryEmailVerified,
      passkeyCount: state.passkeys.length,
      linkedSocialCount: state.socialProviders.length,
    });
    if (!guard.allowed) {
      res.status(400).json({ ok: false, error: guard.reason });
      return;
    }
    state.socialProviders = state.socialProviders.filter((s) => s.provider !== provider);
    pushActivity(state, 'social_unlink', `Memutuskan tautan akun ${provider}`, `Unlinked ${provider} account`);
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Devices & Sessions
  app.post('/api/dashboard/devices/revoke-others', (_req, res) => {
    state.devices = state.devices.filter((d) => d.isCurrent);
    pushActivity(state, 'devices_revoke_all', 'Mengeluarkan semua perangkat lain', 'Signed out of all other devices');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.delete('/api/dashboard/devices/:id', (req, res) => {
    const target = state.devices.find((d) => d.id === req.params.id);
    if (target?.isCurrent) {
      res.status(400).json({ ok: false, error: 'CANNOT_REVOKE_CURRENT_SESSION' });
      return;
    }
    state.devices = state.devices.filter((d) => d.id !== req.params.id);
    pushActivity(
      state,
      'device_revoke',
      `Mengeluarkan perangkat ${target?.deviceName || ''}`.trim(),
      `Signed out device ${target?.deviceName || ''}`.trim()
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Connected Apps & Permissions
  app.delete('/api/dashboard/apps/:clientId', (req, res) => {
    const target = state.connectedApps.find((a) => a.clientId === req.params.clientId);
    state.connectedApps = state.connectedApps.filter((a) => a.clientId !== req.params.clientId);
    pushActivity(
      state,
      'app_revoke',
      `Mencabut akses ${target?.appName || 'aplikasi'}`,
      `Revoked access for ${target?.appName || 'app'}`
    );
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Preferences, Export, Deactivation
  app.patch('/api/dashboard/preferences', (req, res) => {
    const body = req.body as {
      locale?: 'id' | 'en';
      theme?: ThemePreference;
      emailPromo?: boolean;
      emailNews?: boolean;
    };
    if (body.locale === 'id' || body.locale === 'en') state.preferredLocale = body.locale;
    if (body.theme === 'light' || body.theme === 'dark' || body.theme === 'system') {
      state.preferredTheme = body.theme;
    }
    if (typeof body.emailPromo === 'boolean') {
      state.emailPreferences = { ...state.emailPreferences, promo: body.emailPromo };
    }
    if (typeof body.emailNews === 'boolean') {
      state.emailPreferences = { ...state.emailPreferences, news: body.emailNews };
    }
    if (typeof body.emailPromo === 'boolean' || typeof body.emailNews === 'boolean') {
      pushActivity(
        state,
        'email_preferences_update',
        `Memperbarui preferensi email (Promo: ${state.emailPreferences.promo ? 'Aktif' : 'Nonaktif'}, Berita: ${state.emailPreferences.news ? 'Aktif' : 'Nonaktif'})`,
        `Updated email preferences (Promo: ${state.emailPreferences.promo ? 'On' : 'Off'}, News: ${state.emailPreferences.news ? 'On' : 'Off'})`
      );
    }
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  app.post('/api/dashboard/notifications/test', (req, res) => {
    const body = (req.body || {}) as { category?: string };
    const category: NotificationCategory = isValidNotificationCategory(body.category)
      ? body.category
      : 'info';
    const sentFrom = resolveNotificationSender(category);
    const sentFromName = resolveNotificationSenderName(category, state.preferredLocale);
    pushActivity(
      state,
      'email_test',
      `Mengirim email uji coba dari ${sentFromName} (${sentFrom})`,
      `Sent test notification email from ${sentFromName} (${sentFrom})`
    );
    res.json({
      ok: true,
      category,
      sentFrom,
      sentFromName,
      sentTo: state.primaryEmail,
      previewMode: true,
    });
  });

  const handleLocalUnsubscribe = async (req: express.Request, res: express.Response) => {
    const token = String(req.query.token || '');
    const secret = process.env.SESSION_SECRET || 'local-dev-unsubscribe-secret';
    const verified = await verifyUnsubscribeToken({ token, secret });
    if (!verified.valid) {
      if (req.method === 'POST') {
        res.status(400).json({ ok: false, error: 'INVALID_UNSUBSCRIBE_TOKEN' });
        return;
      }
      res
        .status(400)
        .type('html')
        .send(renderUnsubscribeHtmlPage({ locale: state.preferredLocale, success: false }));
      return;
    }
    state.emailPreferences = {
      ...state.emailPreferences,
      [verified.category]: false,
    };
    if (req.method === 'POST') {
      res.json({ ok: true, category: verified.category, subscribed: false });
      return;
    }
    res
      .status(200)
      .type('html')
      .send(
        renderUnsubscribeHtmlPage({
          locale: state.preferredLocale,
          category: verified.category,
          success: true,
        })
      );
  };
  app.get('/api/notifications/unsubscribe', handleLocalUnsubscribe);
  app.post('/api/notifications/unsubscribe', handleLocalUnsubscribe);

  app.get('/api/dashboard/export', (_req, res) => {
    res.json({
      exportedAt: new Date().toISOString(),
      account: serializeDashboardUser(state),
    });
  });

  app.post('/api/dashboard/deactivate', (req, res) => {
    const body = req.body as { action?: 'request' | 'cancel'; confirmUsername?: string };
    if (body.action === 'cancel') {
      state.deactivationRequestedAt = null;
      pushActivity(state, 'deactivate_cancel', 'Membatalkan pengajuan penonaktifan akun', 'Cancelled account deactivation request');
      res.json({ ok: true, user: serializeDashboardUser(state) });
      return;
    }
    if (String(body.confirmUsername ?? '').trim().toLowerCase() !== state.username.toLowerCase()) {
      res.status(400).json({ ok: false, error: 'CONFIRMATION_MISMATCH' });
      return;
    }
    state.deactivationRequestedAt = new Date().toISOString();
    pushActivity(state, 'deactivate_request', 'Mengajukan penonaktifan akun (masa tenggang 30 hari)', 'Requested account deactivation (30-day grace period)');
    res.json({ ok: true, user: serializeDashboardUser(state) });
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VZ Account Dashboard running on http://localhost:${PORT}`);
  });
}

startServer();
