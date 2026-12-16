/// <reference types="./cf-types.d.ts" />
// VZ Account Dashboard — Dedicated Cloudflare Worker for `myaccount.vz.gay` (`vzdashboard`)
//
// Architecture:
// - Strictly acts as an OIDC PKCE Client to `accounts.vz.gay` (Single Source of Truth for identity)
// - Zero auth-issuer / login-form / social-OAuth-provider server logic
// - Stores extended profile, VZ Pay billing, public profile privacy & slug tombstones,
//   device sessions, and connected app consents in isolated `DASHBOARD_DB` (vzdashboard-db)
// - Stores user profile avatars in Cloudflare R2 (`AVATARS_R2`)
// - Communicates strictly read-only with VZ ecosystem Workers over zero-latency Cloudflare Service Bindings

import type {
  CfD1Database,
  CfExecutionContext,
  CfFetcher,
  CfKVNamespace,
  CfR2Bucket,
  CfScheduledController,
  CfSendEmail,
} from './cf-types.d.ts';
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
  type PhoneChannel,
} from '../src/lib/authCore.ts';
import {
  ALL_SOCIAL_PROVIDERS,
  AVATAR_MAX_BYTES,
  buildAccountsAuthorizeUrl,
  canClaimPublicSlug,
  canUnlinkSocialProvider,
  detectAvatarMimeAndValidate,
  evaluateVzMailActivationRequest,
  generatePkceVerifier,
  mergeConnectedApps,
  normalizeConnectedAppsFromRpc,
  normalizeSocialProvidersFromRpc,
  parseSocialProviderAvailability,
  sanitizePublicSlug,
  sanitizePublicUrl,
  validateBillingProfile,
  type OAuthSocialProvider,
} from '../src/lib/dashboardCore.ts';

import {
  aggregateUserEcosystemOverview,
  buildPlatformCatalogPayload,
  type EcosystemAggregatorEnv,
} from './ecosystemAggregator.ts';
import {
  buildBillingUpdatedEmail,
  buildNotificationEmail,
  buildTestNotificationEmail,
  buildUnsubscribeUrl,
  createUnsubscribeToken,
  decodeBase64ToBytes,
  isOptionalSubscriptionCategory,
  isValidNotificationCategory,
  isValidNotificationRecipient,
  renderUnsubscribeHtmlPage,
  resolveNotificationSender,
  resolveNotificationSenderName,
  validateEmailAttachments,
  verifyUnsubscribeToken,
  type NotificationCategory,
  type NotificationEmailMessage,
  type NotificationEventInput,
  type NotificationLocale,
  type OptionalSubscriptionCategory,
} from '../src/lib/emailNotifications.ts';

interface Env extends EcosystemAggregatorEnv {
  ASSETS: CfFetcher;
  DASHBOARD_DB: CfD1Database;
  BILLING_DB?: CfD1Database;
  DASHBOARD_KV: CfKVNamespace;
  AVATARS_R2?: CfR2Bucket;
  SEND_EMAIL?: CfSendEmail;
  VZACCOUNTS?: CfFetcher;
  APP_URL?: string;
  VZ_ACCOUNTS_ISSUER?: string;
  VZ_OIDC_CLIENT_ID?: string;
  VZ_OIDC_REDIRECT_URI?: string;
  VZ_OIDC_SCOPE?: string;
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
  SESSION_SECRET?: string;
  INTERNAL_RPC_SECRET?: string;
}

function getBillingDb(env: Env): CfD1Database {
  return env.BILLING_DB ?? env.DASHBOARD_DB;
}

let dashboardSchemaReady = false;
let dashboardSchemaPromise: Promise<void> | null = null;
let billingSchemaReady = false;
let billingSchemaPromise: Promise<void> | null = null;

async function ensureDashboardSchema(env: Env): Promise<void> {
  if (dashboardSchemaReady) return;
  if (!dashboardSchemaPromise) {
    dashboardSchemaPromise = (async () => {
      const ddlStatements = [
        `CREATE TABLE IF NOT EXISTS dashboard_profiles (
          owner_sub TEXT PRIMARY KEY,
          legacy_auth0_sub TEXT DEFAULT NULL,
          username TEXT NOT NULL UNIQUE,
          vz_mail TEXT NOT NULL UNIQUE,
          vz_mail_activated INTEGER NOT NULL DEFAULT 0,
          vz_mail_activated_at TEXT DEFAULT NULL,
          primary_email TEXT NOT NULL,
          display_name TEXT NOT NULL,
          first_name TEXT NOT NULL,
          middle_name TEXT NOT NULL DEFAULT '',
          last_name TEXT NOT NULL DEFAULT '',
          birth_place TEXT NOT NULL DEFAULT '',
          birth_date TEXT NOT NULL DEFAULT '',
          gender TEXT NOT NULL DEFAULT 'prefer_not_to_say',
          custom_gender TEXT NOT NULL DEFAULT '',
          account_type TEXT NOT NULL DEFAULT 'personal',
          avatar_r2_key TEXT DEFAULT NULL,
          avatar_content_type TEXT DEFAULT NULL,
          avatar_updated_at TEXT DEFAULT NULL,
          one_time_username_eligible INTEGER NOT NULL DEFAULT 1,
          one_time_username_claimed_at TEXT DEFAULT NULL,
          preferred_locale TEXT NOT NULL DEFAULT 'id',
          preferred_theme TEXT NOT NULL DEFAULT 'system',
          email_pref_promo INTEGER NOT NULL DEFAULT 0,
          email_pref_news INTEGER NOT NULL DEFAULT 1,
          deactivation_requested_at TEXT DEFAULT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_dashboard_profiles_legacy_sub ON dashboard_profiles (legacy_auth0_sub)`,
        `CREATE TABLE IF NOT EXISTS public_profile_settings (
          owner_sub TEXT PRIMARY KEY,
          public_slug TEXT NOT NULL UNIQUE,
          visibility TEXT NOT NULL DEFAULT 'public',
          allow_search_indexing INTEGER NOT NULL DEFAULT 1,
          allow_verified_public_directory INTEGER NOT NULL DEFAULT 1,
          headline TEXT NOT NULL DEFAULT '',
          bio TEXT NOT NULL DEFAULT '',
          location TEXT NOT NULL DEFAULT '',
          website_url TEXT NOT NULL DEFAULT '',
          show_avatar INTEGER NOT NULL DEFAULT 1,
          show_bio INTEGER NOT NULL DEFAULT 1,
          show_social_links INTEGER NOT NULL DEFAULT 1,
          show_ecosystem_badges INTEGER NOT NULL DEFAULT 1,
          show_vz_mail INTEGER NOT NULL DEFAULT 0,
          show_birthday_mode TEXT NOT NULL DEFAULT 'hidden',
          social_links_json TEXT NOT NULL DEFAULT '[]',
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_public_profile_slug ON public_profile_settings (public_slug)`,
        `CREATE TABLE IF NOT EXISTS profile_slug_tombstones (
          slug TEXT PRIMARY KEY,
          owner_sub TEXT NOT NULL,
          replaced_by_slug TEXT DEFAULT NULL,
          reason TEXT NOT NULL DEFAULT 'renamed',
          retired_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_slug_tombstones_owner ON profile_slug_tombstones (owner_sub, retired_at DESC)`,
        `CREATE TABLE IF NOT EXISTS user_device_sessions (
          id TEXT PRIMARY KEY,
          owner_sub TEXT NOT NULL,
          device_name TEXT NOT NULL,
          device_type TEXT NOT NULL DEFAULT 'desktop',
          browser_os TEXT NOT NULL,
          location_label TEXT NOT NULL DEFAULT '',
          ip_masked TEXT NOT NULL DEFAULT '',
          is_current INTEGER NOT NULL DEFAULT 0,
          revoked INTEGER NOT NULL DEFAULT 0,
          last_active_at TEXT NOT NULL DEFAULT (datetime('now')),
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_device_sessions_user ON user_device_sessions (owner_sub, revoked, last_active_at DESC)`,
        `CREATE TABLE IF NOT EXISTS user_connected_apps (
          id TEXT PRIMARY KEY,
          owner_sub TEXT NOT NULL,
          client_id TEXT NOT NULL,
          app_name TEXT NOT NULL,
          app_domain TEXT NOT NULL,
          app_category TEXT NOT NULL DEFAULT 'ecosystem',
          scopes_json TEXT NOT NULL DEFAULT '[]',
          granted_at TEXT NOT NULL DEFAULT (datetime('now')),
          last_used_at TEXT NOT NULL DEFAULT (datetime('now')),
          revoked_at TEXT DEFAULT NULL,
          UNIQUE (owner_sub, client_id)
        )`,
        `CREATE INDEX IF NOT EXISTS idx_connected_apps_user ON user_connected_apps (owner_sub, app_category)`,
        `CREATE TABLE IF NOT EXISTS dashboard_activity_logs (
          id TEXT PRIMARY KEY,
          owner_sub TEXT NOT NULL,
          action_type TEXT NOT NULL,
          summary_id TEXT NOT NULL,
          summary_en TEXT NOT NULL,
          device_label TEXT NOT NULL DEFAULT '',
          location_label TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON dashboard_activity_logs (owner_sub, created_at DESC)`,
      ];
      for (const sql of ddlStatements) {
        await env.DASHBOARD_DB.prepare(sql).run();
      }
      // Safe column upgrades for pre-existing dashboard_profiles tables
      for (const alterSql of [
        `ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated_at TEXT DEFAULT NULL`,
        `ALTER TABLE dashboard_profiles ADD COLUMN email_pref_promo INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE dashboard_profiles ADD COLUMN email_pref_news INTEGER NOT NULL DEFAULT 1`,
      ]) {
        try {
          await env.DASHBOARD_DB.prepare(alterSql).run();
        } catch {
          // Column already exists
        }
      }
      dashboardSchemaReady = true;
    })().catch((err) => {
      dashboardSchemaPromise = null;
      throw err;
    });
  }
  await dashboardSchemaPromise;
}

async function ensureBillingSchema(env: Env): Promise<void> {
  if (billingSchemaReady) return;
  if (!billingSchemaPromise) {
    billingSchemaPromise = (async () => {
      const db = getBillingDb(env);
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS user_billing_profiles (
            owner_sub TEXT PRIMARY KEY,
            company_name TEXT NOT NULL DEFAULT '',
            address_line1 TEXT NOT NULL DEFAULT '',
            address_line2 TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            state_province TEXT NOT NULL DEFAULT '',
            postal_code TEXT NOT NULL DEFAULT '',
            country_code TEXT NOT NULL DEFAULT 'ID',
            billing_phone TEXT NOT NULL DEFAULT '',
            tax_id TEXT NOT NULL DEFAULT '',
            preferred_currency TEXT NOT NULL DEFAULT 'IDR',
            paperless_receipt_default INTEGER NOT NULL DEFAULT 1,
            auto_renew_default INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_billing_profiles_updated_at ON user_billing_profiles (updated_at DESC)`
        )
        .run();
      billingSchemaReady = true;
    })().catch((err) => {
      billingSchemaPromise = null;
      throw err;
    });
  }
  await billingSchemaPromise;
}

interface DashboardSession {
  ownerSub: string;
  username: string;
  vzMail: string;
  primaryEmail: string;
  sessionId: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_COOKIE = 'vz_dashboard_session';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get('Cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function readSessionToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return readCookie(request, SESSION_COOKIE);
}

function buildSessionCookie(token: string, maxAgeSec = 60 * 60 * 24 * 14): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`;
}

function isSameOriginMutationAllowed(request: Request, url: URL): boolean {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return true;
  }
  if (request.headers.get('X-Requested-With') === 'VZDashboard') {
    return true;
  }
  const origin = request.headers.get('Origin');
  if (origin && origin === url.origin) {
    return true;
  }
  return false;
}

async function getSession(env: Env, request: Request): Promise<DashboardSession | null> {
  const token = readSessionToken(request);
  if (!token) return null;
  const raw = await env.DASHBOARD_KV.get(`dash_sess:${await sha256Hex(token)}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DashboardSession;
    if (parsed.expiresAt && parsed.expiresAt < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function callAccountsInternalRpcDetailed<T>(
  env: Env,
  path: string,
  body: Record<string, unknown>
): Promise<{ available: boolean; ok: boolean; status: number; data: (T & { error?: string }) | null }> {
  if (!env.VZACCOUNTS || !env.INTERNAL_RPC_SECRET) {
    return { available: false, ok: false, status: 503, data: null };
  }
  try {
    const resp = await env.VZACCOUNTS.fetch(`https://vzaccounts.internal${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VZ-Internal-Secret': env.INTERNAL_RPC_SECRET,
      },
      body: JSON.stringify(body),
    });
    const parsed = (await resp.json().catch(() => null)) as (T & { error?: string }) | null;
    return { available: true, ok: resp.ok, status: resp.status, data: parsed };
  } catch {
    return { available: true, ok: false, status: 502, data: null };
  }
}

async function callAccountsInternalRpc<T>(
  env: Env,
  path: string,
  body: Record<string, unknown>
): Promise<T | null> {
  const res = await callAccountsInternalRpcDetailed<T>(env, path, body);
  return res.ok ? res.data : null;
}

async function logActivity(
  env: Env,
  ownerSub: string,
  actionType: string,
  summaryId: string,
  summaryEn: string,
  request: Request
): Promise<void> {
  try {
    await ensureDashboardSchema(env);
    const ua = (request.headers.get('User-Agent') || 'Browser').slice(0, 80);
    await env.DASHBOARD_DB.prepare(
      `INSERT INTO dashboard_activity_logs (id, owner_sub, action_type, summary_id, summary_en, device_label, location_label)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(`act_${randomToken(8)}`, ownerSub, actionType, summaryId, summaryEn, ua, 'Indonesia')
      .run();
  } catch (err) {
    console.error('[vzdashboard] logActivity failed:', err);
  }
}

function getEmailSigningSecret(env: Env): string {
  return env.SESSION_SECRET || env.INTERNAL_RPC_SECRET || '';
}

async function buildSignedUnsubscribeUrl(
  env: Env,
  ownerSub: string,
  category: OptionalSubscriptionCategory
): Promise<string | undefined> {
  const secret = getEmailSigningSecret(env);
  if (!secret || !ownerSub) return undefined;
  const token = await createUnsubscribeToken({ ownerSub, category, secret });
  const appUrl = env.APP_URL || 'https://myaccount.vz.gay';
  return buildUnsubscribeUrl(appUrl, token);
}

async function dispatchCfEmail(
  env: Env,
  message: NotificationEmailMessage | null
): Promise<{ sent: boolean; reason?: 'UNAVAILABLE' | 'INVALID_RECIPIENT' | 'SEND_FAILED' }> {
  if (!message) return { sent: false, reason: 'INVALID_RECIPIENT' };
  if (!env.SEND_EMAIL) return { sent: false, reason: 'UNAVAILABLE' };
  try {
    await env.SEND_EMAIL.send({
      from: { email: message.from, name: message.fromName },
      to: message.toName ? { email: message.to, name: message.toName } : message.to,
      replyTo: message.replyTo,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
      ...(message.attachments && message.attachments.length > 0
        ? {
            attachments: message.attachments.map((att) => ({
              filename: att.filename,
              content: decodeBase64ToBytes(att.contentBase64),
              contentType: att.contentType,
              disposition: 'attachment' as const,
            })),
          }
        : {}),
    });
    return { sent: true };
  } catch (err) {
    console.error('[vzdashboard] SEND_EMAIL failed:', message.category, message.from, err);
    return { sent: false, reason: 'SEND_FAILED' };
  }
}

async function getNotificationRecipientContext(
  env: Env,
  session: DashboardSession
): Promise<{ to: string; displayName: string; username: string; locale: NotificationLocale }> {
  try {
    const row = await env.DASHBOARD_DB.prepare(
      `SELECT primary_email, display_name, username, preferred_locale FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
    )
      .bind(session.ownerSub)
      .first<{
        primary_email: string | null;
        display_name: string | null;
        username: string | null;
        preferred_locale: string | null;
      }>();
    return {
      to: (row?.primary_email || session.primaryEmail || '').trim(),
      displayName: (row?.display_name || row?.username || session.username || '').trim(),
      username: (row?.username || session.username || '').trim(),
      locale: row?.preferred_locale === 'en' ? 'en' : 'id',
    };
  } catch {
    return {
      to: (session.primaryEmail || '').trim(),
      displayName: (session.username || '').trim(),
      username: (session.username || '').trim(),
      locale: 'id',
    };
  }
}

function queueUserNotificationEmail(
  ctx: CfExecutionContext,
  env: Env,
  session: DashboardSession,
  input: Omit<NotificationEventInput, 'to' | 'locale' | 'displayName' | 'username' | 'env'>
): void {
  if (!env.SEND_EMAIL) return;
  ctx.waitUntil(
    (async () => {
      const recipient = await getNotificationRecipientContext(env, session);
      if (!isValidNotificationRecipient(recipient.to)) return;
      const msg = buildNotificationEmail({
        ...input,
        to: recipient.to,
        locale: recipient.locale,
        displayName: recipient.displayName,
        username: recipient.username,
        env,
      });
      await dispatchCfEmail(env, msg);
    })()
  );
}

async function loadFullDashboardUser(env: Env, session: DashboardSession) {
  await Promise.all([ensureDashboardSchema(env), ensureBillingSchema(env)]);
  const profile = await env.DASHBOARD_DB.prepare(
    `SELECT * FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
  )
    .bind(session.ownerSub)
    .first<Record<string, string | number | null>>();

  const billing = await getBillingDb(env)
    .prepare(`SELECT * FROM user_billing_profiles WHERE owner_sub = ? LIMIT 1`)
    .bind(session.ownerSub)
    .first<Record<string, string | number | null>>();

  const publicProfile = await env.DASHBOARD_DB.prepare(
    `SELECT * FROM public_profile_settings WHERE owner_sub = ? LIMIT 1`
  )
    .bind(session.ownerSub)
    .first<Record<string, string | number | null>>();

  const tombstonesRes = await env.DASHBOARD_DB.prepare(
    `SELECT slug, owner_sub, replaced_by_slug, reason, retired_at
     FROM profile_slug_tombstones WHERE owner_sub = ? ORDER BY retired_at DESC LIMIT 20`
  )
    .bind(session.ownerSub)
    .all<Record<string, string | null>>();

  const devicesRes = await env.DASHBOARD_DB.prepare(
    `SELECT id, device_name, device_type, browser_os, location_label, ip_masked, is_current, last_active_at, created_at
     FROM user_device_sessions WHERE owner_sub = ? AND revoked = 0 ORDER BY is_current DESC, last_active_at DESC`
  )
    .bind(session.ownerSub)
    .all<Record<string, string | number>>();

  const appsRes = await env.DASHBOARD_DB.prepare(
    `SELECT id, client_id, app_name, app_domain, app_category, scopes_json, granted_at, last_used_at
     FROM user_connected_apps WHERE owner_sub = ? AND revoked_at IS NULL ORDER BY app_category ASC, last_used_at DESC`
  )
    .bind(session.ownerSub)
    .all<Record<string, string>>();

  const logsRes = await env.DASHBOARD_DB.prepare(
    `SELECT id, action_type, summary_id, summary_en, device_label, location_label, created_at
     FROM dashboard_activity_logs WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 25`
  )
    .bind(session.ownerSub)
    .all<Record<string, string>>();

  // Hydrate identity & security overview from accounts.vz.gay (Single Source of Truth) via Service Binding
  const secRpc = await callAccountsInternalRpc<{
    ok: boolean;
    user?: Record<string, string | number | null>;
    methods?: Array<{ id: string; method_type: string; label: string; enabled: number; created_at: string }>;
    socialProviders?: Array<{
      provider: string;
      email?: string | null;
      provider_email?: string | null;
      linkedAt?: string | null;
      linked_at?: string | null;
    }>;
    retiredUsernames?: Array<{
      username: string;
      replaced_by_username: string | null;
      reason: string;
      retired_at: string;
    }>;
    connectedApps?: unknown[];
    oauthConsents?: unknown[];
    consents?: unknown[];
  }>(env, '/internal/v1/security/overview', { userId: session.ownerSub });

  const secUser = secRpc?.user;
  const secMethods = (secRpc?.methods ?? []).filter((m) => Number(m.enabled) === 1);
  const enabled2fa = Array.from(new Set(secMethods.map((m) => m.method_type)));
  const passkeys = secMethods
    .filter((m) => m.method_type === 'passkey')
    .map((m) => ({ id: m.id, label: m.label, createdAt: m.created_at }));
  const linkedSocialProviders = normalizeSocialProvidersFromRpc(secRpc?.socialProviders);
  const rpcConnectedApps = normalizeConnectedAppsFromRpc(
    secRpc?.connectedApps ?? secRpc?.oauthConsents ?? secRpc?.consents
  );

  const firstName = String(profile?.first_name || session.username);
  const middleName = String(profile?.middle_name || '');
  const lastName = String(profile?.last_name || '');
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ');
  const avatarKey = profile?.avatar_r2_key ? String(profile.avatar_r2_key) : null;

  let socialLinks: Array<{ platform: string; label: string; url: string }> = [];
  if (publicProfile?.social_links_json) {
    try {
      socialLinks = JSON.parse(String(publicProfile.social_links_json));
    } catch {
      socialLinks = [];
    }
  }

  const resolvedUsername = String(secUser?.username || profile?.username || session.username);
  const resolvedVzMail = String(secUser?.vz_mail || profile?.vz_mail || session.vzMail);
  const resolvedVzMailActivated =
    secUser && secUser.vz_mail_activated !== undefined
      ? Boolean(secUser.vz_mail_activated)
      : Boolean(profile?.vz_mail_activated);
  const resolvedVzMailActivatedAt =
    secUser?.vz_mail_activated_at
      ? String(secUser.vz_mail_activated_at)
      : profile?.vz_mail_activated_at
      ? String(profile.vz_mail_activated_at)
      : null;
  const resolvedOneTimeEligible =
    secUser && secUser.one_time_username_eligible !== undefined
      ? Boolean(secUser.one_time_username_eligible)
      : Boolean(profile?.one_time_username_eligible);
  const resolvedOneTimeClaimedAt =
    secUser?.one_time_username_claimed_at
      ? String(secUser.one_time_username_claimed_at)
      : profile?.one_time_username_claimed_at
      ? String(profile.one_time_username_claimed_at)
      : null;

  // Merge retired usernames from vzaccounts-db with local profile_slug_tombstones
  const mergedRetiredMap = new Map<
    string,
    {
      slug: string;
      ownerSub: string;
      replacedBySlug: string | null;
      reason: 'renamed' | 'username_claimed' | 'deleted';
      retiredAt: string;
    }
  >();
  for (const r of tombstonesRes.results ?? []) {
    const slug = String(r.slug);
    mergedRetiredMap.set(slug, {
      slug,
      ownerSub: String(r.owner_sub),
      replacedBySlug: r.replaced_by_slug ? String(r.replaced_by_slug) : null,
      reason: (r.reason as 'renamed' | 'username_claimed' | 'deleted') || 'renamed',
      retiredAt: String(r.retired_at),
    });
  }
  for (const r of secRpc?.retiredUsernames ?? []) {
    const slug = String(r.username);
    if (!mergedRetiredMap.has(slug)) {
      mergedRetiredMap.set(slug, {
        slug,
        ownerSub: session.ownerSub,
        replacedBySlug: r.replaced_by_username ? String(r.replaced_by_username) : null,
        reason: (r.reason as 'renamed' | 'username_claimed' | 'deleted') || 'username_claimed',
        retiredAt: String(r.retired_at),
      });
    }
  }

  return {
    id: session.ownerSub,
    username: resolvedUsername,
    vzMail: resolvedVzMail,
    vzMailActivated: resolvedVzMailActivated,
    vzMailActivatedAt: resolvedVzMailActivatedAt,
    primaryEmail: String(secUser?.primary_email || profile?.primary_email || session.primaryEmail),
    primaryEmailVerified: secUser ? Boolean(secUser.primary_email_verified) : true,
    displayName: String(profile?.display_name || fullName || resolvedUsername),
    firstName,
    middleName,
    lastName,
    fullName,
    birthPlace: String(profile?.birth_place || ''),
    birthDate: String(profile?.birth_date || '2000-01-01'),
    gender: String(profile?.gender || 'prefer_not_to_say'),
    customGender: String(profile?.custom_gender || ''),
    accountType: String(profile?.account_type || 'personal'),
    avatarUrl: avatarKey ? `/api/avatar/${encodeURIComponent(session.ownerSub)}/${encodeURIComponent(avatarKey)}` : null,
    oneTimeUsernameEligible: resolvedOneTimeEligible,
    oneTimeUsernameClaimedAt: resolvedOneTimeClaimedAt,
    preferredLocale: profile?.preferred_locale === 'en' ? 'en' : 'id',
    preferredTheme:
      profile?.preferred_theme === 'dark' || profile?.preferred_theme === 'light'
        ? profile.preferred_theme
        : 'system',
    emailPreferences: {
      promo: Boolean(profile?.email_pref_promo ?? 0),
      news: profile?.email_pref_news == null ? true : Boolean(profile.email_pref_news),
    },
    deactivationRequestedAt: profile?.deactivation_requested_at ? String(profile.deactivation_requested_at) : null,
    passwordEnabled: secUser ? Boolean(secUser.password_enabled) : true,
    recoveryEmail: secUser?.recovery_email ? String(secUser.recovery_email) : session.primaryEmail,
    recoveryEmailVerified: secUser ? Boolean(secUser.recovery_email_verified) : true,
    phoneNumber: secUser?.phone_number ? String(secUser.phone_number) : null,
    phoneChannel: (secUser?.phone_channel as PhoneChannel) || 'telegram',
    phoneVerified: secUser ? Boolean(secUser.phone_verified) : false,
    totpEnabled: enabled2fa.includes('totp'),
    recoveryPhraseEnabled: enabled2fa.includes('recovery_phrase'),
    passkeys,
    enabled2faMethods: enabled2fa,
    socialProviders: linkedSocialProviders,
    billing: {
      companyName: String(billing?.company_name || ''),
      addressLine1: String(billing?.address_line1 || ''),
      addressLine2: String(billing?.address_line2 || ''),
      city: String(billing?.city || ''),
      stateProvince: String(billing?.state_province || ''),
      postalCode: String(billing?.postal_code || ''),
      countryCode: String(billing?.country_code || 'ID'),
      billingPhone: String(billing?.billing_phone || ''),
      taxId: String(billing?.tax_id || ''),
      preferredCurrency: billing?.preferred_currency === 'USD' ? 'USD' : 'IDR',
      paperlessReceiptDefault: billing ? Boolean(billing.paperless_receipt_default) : true,
      autoRenewDefault: billing ? Boolean(billing.auto_renew_default) : true,
    },
    publicProfile: {
      publicSlug: String(publicProfile?.public_slug || profile?.username || session.username),
      visibility: String(publicProfile?.visibility || 'public'),
      allowSearchIndexing: publicProfile ? Boolean(publicProfile.allow_search_indexing) : true,
      allowVerifiedPublicDirectory: Boolean(publicProfile?.allow_verified_public_directory),
      headline: String(publicProfile?.headline || ''),
      bio: String(publicProfile?.bio || ''),
      location: String(publicProfile?.location || ''),
      websiteUrl: String(publicProfile?.website_url || ''),
      showAvatar: publicProfile ? Boolean(publicProfile.show_avatar) : true,
      showBio: publicProfile ? Boolean(publicProfile.show_bio) : true,
      showSocialLinks: publicProfile ? Boolean(publicProfile.show_social_links) : true,
      showEcosystemBadges: publicProfile ? Boolean(publicProfile.show_ecosystem_badges) : true,
      showVzMail: Boolean(publicProfile?.show_vz_mail),
      showBirthdayMode: String(publicProfile?.show_birthday_mode || 'hidden'),
      socialLinks,
      retiredSlugs: Array.from(mergedRetiredMap.values()),
    },
    devices: (devicesRes.results ?? []).map((d) => ({
      id: String(d.id),
      deviceName: String(d.device_name),
      deviceType: (d.device_type as 'desktop' | 'mobile' | 'tablet') || 'desktop',
      browserOs: String(d.browser_os),
      locationLabel: String(d.location_label),
      ipMasked: String(d.ip_masked),
      isCurrent: String(d.id) === session.sessionId || Boolean(d.is_current),
      lastActiveAt: String(d.last_active_at),
      createdAt: String(d.created_at),
    })),
    connectedApps: mergeConnectedApps({
      rpcApps: rpcConnectedApps,
      localApps: (appsRes.results ?? []).map((a) => ({
        id: String(a.id),
        clientId: String(a.client_id),
        appName: String(a.app_name),
        appDomain: String(a.app_domain),
        appCategory: a.app_category === 'third_party' ? 'third_party' : 'ecosystem',
        scopes: (() => {
          try {
            return JSON.parse(String(a.scopes_json)) as string[];
          } catch {
            return ['openid', 'profile'];
          }
        })(),
        grantedAt: String(a.granted_at),
        lastUsedAt: String(a.last_used_at),
      })),
    }),
    activityLogs: (logsRes.results ?? []).map((l) => ({
      id: String(l.id),
      actionType: String(l.action_type),
      summaryId: String(l.summary_id),
      summaryEn: String(l.summary_en),
      deviceLabel: String(l.device_label),
      locationLabel: String(l.location_label),
      createdAt: String(l.created_at),
    })),
    createdAt: String(profile?.updated_at || new Date().toISOString()),
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: CfExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // ------------------------------------------------------------------------
    // 0. VZ Platform & VZ Devs Plug-and-Play Public Catalog Endpoint
    // ------------------------------------------------------------------------
    if (path === '/api/v1/platform/catalog' && request.method === 'GET') {
      return json(buildPlatformCatalogPayload(), 200, {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=300',
      });
    }
    const accountsIssuer = (env.VZ_ACCOUNTS_ISSUER || 'https://accounts.vz.gay').replace(/\/+$/, '');
    const clientId = env.VZ_OIDC_CLIENT_ID || 'vzmyaccount';
    const redirectUri = env.VZ_OIDC_REDIRECT_URI || `${url.origin}/auth/callback`;
    const scope = env.VZ_OIDC_SCOPE || 'openid profile email vz.security';

    // ------------------------------------------------------------------------
    // 1. Internal Service Binding RPC (for upcoming `profile.vz.gay` Next.js Worker)
    // ------------------------------------------------------------------------
    if (path.startsWith('/internal/v1/')) {
      const provided = request.headers.get('X-VZ-Internal-Secret') ?? '';
      if (!env.INTERNAL_RPC_SECRET || !constantTimeEqual(provided, env.INTERNAL_RPC_SECRET)) {
        return json({ ok: false, error: 'FORBIDDEN' }, 403);
      }
      await Promise.all([ensureDashboardSchema(env), ensureBillingSchema(env)]);

      if (path === '/internal/v1/profile/public' && request.method === 'POST') {
        const body = (await request.json()) as { slug?: string };
        const cleanSlug = sanitizePublicSlug(body.slug);
        if (!cleanSlug) return json({ ok: false, error: 'INVALID_SLUG' }, 400);

        const row = await env.DASHBOARD_DB.prepare(
          `SELECT p.*, d.username, d.vz_mail, d.display_name, d.avatar_r2_key, d.birth_date
           FROM public_profile_settings p
           JOIN dashboard_profiles d ON d.owner_sub = p.owner_sub
           WHERE p.public_slug = ? LIMIT 1`
        )
          .bind(cleanSlug)
          .first<Record<string, string | number | null>>();

        if (!row) {
          // Check tombstone so profile.vz.gay can return 301 redirect or 410 Gone
          const tomb = await env.DASHBOARD_DB.prepare(
            `SELECT slug, replaced_by_slug, reason FROM profile_slug_tombstones WHERE slug = ? LIMIT 1`
          )
            .bind(cleanSlug)
            .first<Record<string, string | null>>();
          if (tomb) {
            return json({ ok: false, error: 'SLUG_RETIRED', replacedBySlug: tomb.replaced_by_slug }, 410);
          }
          return json({ ok: false, error: 'NOT_FOUND' }, 404);
        }

        if (row.visibility === 'private') {
          return json({ ok: false, error: 'PROFILE_PRIVATE' }, 404);
        }

        return json({
          ok: true,
          profile: {
            ownerSub: row.owner_sub,
            publicSlug: row.public_slug,
            visibility: row.visibility,
            allowSearchIndexing: Boolean(row.allow_search_indexing),
            displayName: row.display_name,
            username: row.username,
            vzMail: row.show_vz_mail ? row.vz_mail : null,
            avatarUrl:
              row.show_avatar && row.avatar_r2_key
                ? `${url.origin}/api/avatar/${encodeURIComponent(String(row.owner_sub))}/${encodeURIComponent(String(row.avatar_r2_key))}`
                : null,
            headline: row.headline,
            bio: row.show_bio ? row.bio : '',
            location: row.location,
            websiteUrl: row.website_url,
            showEcosystemBadges: Boolean(row.show_ecosystem_badges),
            socialLinks: row.show_social_links ? JSON.parse(String(row.social_links_json || '[]')) : [],
          },
        });
      }

      if (path === '/internal/v1/billing/profile' && request.method === 'GET') {
        const ownerSub = (
          url.searchParams.get('ownerSub') ||
          request.headers.get('X-VZ-User-Sub') ||
          ''
        ).trim();
        if (!ownerSub) {
          return json({ ok: false, error: 'MISSING_OWNER_SUB' }, 400);
        }

        const billing = await getBillingDb(env)
          .prepare(`SELECT * FROM user_billing_profiles WHERE owner_sub = ? LIMIT 1`)
          .bind(ownerSub)
          .first<Record<string, string | number | null>>();

        const profile = await env.DASHBOARD_DB.prepare(
          `SELECT display_name, first_name, middle_name, last_name, primary_email, vz_mail
           FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
        )
          .bind(ownerSub)
          .first<Record<string, string | null>>();

        return json({
          ok: true,
          ownerSub,
          customer: profile
            ? {
                displayName: profile.display_name || '',
                fullName: [profile.first_name, profile.middle_name, profile.last_name]
                  .filter(Boolean)
                  .join(' '),
                primaryEmail: profile.primary_email || '',
                vzMail: profile.vz_mail || '',
              }
            : null,
          billing: billing
            ? {
                companyName: String(billing.company_name ?? ''),
                addressLine1: String(billing.address_line1 ?? ''),
                addressLine2: String(billing.address_line2 ?? ''),
                city: String(billing.city ?? ''),
                stateProvince: String(billing.state_province ?? ''),
                postalCode: String(billing.postal_code ?? ''),
                countryCode: String(billing.country_code ?? 'ID'),
                billingPhone: String(billing.billing_phone ?? ''),
                taxId: String(billing.tax_id ?? ''),
                preferredCurrency: billing.preferred_currency === 'USD' ? 'USD' : 'IDR',
                paperlessReceiptDefault: Boolean(billing.paperless_receipt_default ?? 1),
                autoRenewDefault: Boolean(billing.auto_renew_default ?? 1),
                updatedAt: billing.updated_at ? String(billing.updated_at) : null,
              }
            : null,
        });
      }

      if (path === '/internal/v1/notifications/email' && request.method === 'POST') {
        const body = (await request.json()) as {
          category?: string;
          ownerSub?: string;
          to?: string;
          locale?: string;
          displayName?: string;
          username?: string;
          subjectId?: string;
          subjectEn?: string;
          preheaderId?: string;
          preheaderEn?: string;
          titleId?: string;
          titleEn?: string;
          bodyId?: string;
          bodyEn?: string;
          details?: Array<{ labelId: string; labelEn: string; value: string }>;
          ctaLabelId?: string;
          ctaLabelEn?: string;
          ctaUrl?: string;
          securityTip?: boolean;
          attachments?: unknown;
        };
        const category: NotificationCategory = isValidNotificationCategory(body.category)
          ? body.category
          : 'info';
        if (!isValidNotificationRecipient(body.to)) {
          return json({ ok: false, error: 'INVALID_EMAIL' }, 400);
        }

        const ownerSub = String(body.ownerSub ?? '').trim();
        let unsubscribeUrl: string | undefined;

        // Enforce opt-in/opt-out preferences automatically for optional promo/news channels
        if (isOptionalSubscriptionCategory(category) && ownerSub) {
          await ensureDashboardSchema(env);
          const prefRow = await env.DASHBOARD_DB.prepare(
            `SELECT email_pref_promo, email_pref_news FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
          )
            .bind(ownerSub)
            .first<{ email_pref_promo: number | null; email_pref_news: number | null }>();
          const optedIn =
            category === 'promo'
              ? Boolean(prefRow?.email_pref_promo ?? 0)
              : prefRow?.email_pref_news == null
              ? true
              : Boolean(prefRow.email_pref_news);
          if (!optedIn) {
            return json({ ok: false, error: 'EMAIL_UNSUBSCRIBED', skipped: true }, 200);
          }
          unsubscribeUrl = await buildSignedUnsubscribeUrl(env, ownerSub, category);
        }

        const attachmentCheck = validateEmailAttachments(body.attachments);
        if (!attachmentCheck.ok) {
          return json({ ok: false, error: attachmentCheck.error }, 400);
        }

        const titleId = String(body.titleId ?? body.titleEn ?? '').trim().slice(0, 140);
        const titleEn = String(body.titleEn ?? body.titleId ?? '').trim().slice(0, 140);
        const bodyId = String(body.bodyId ?? body.bodyEn ?? '').trim().slice(0, 2000);
        const bodyEn = String(body.bodyEn ?? body.bodyId ?? '').trim().slice(0, 2000);
        if (!titleId || !bodyId) {
          return json({ ok: false, error: 'EMPTY' }, 400);
        }
        const safeDetails = Array.isArray(body.details)
          ? body.details.slice(0, 8).map((d) => ({
              labelId: String(d?.labelId ?? '').slice(0, 64),
              labelEn: String(d?.labelEn ?? d?.labelId ?? '').slice(0, 64),
              value: String(d?.value ?? '').slice(0, 200),
            }))
          : undefined;
        const msg = buildNotificationEmail({
          category,
          to: body.to,
          locale: body.locale === 'en' ? 'en' : 'id',
          displayName: String(body.displayName ?? '').slice(0, 80),
          username: String(body.username ?? '').slice(0, 40),
          subjectId: body.subjectId ? String(body.subjectId).slice(0, 140) : undefined,
          subjectEn: body.subjectEn ? String(body.subjectEn).slice(0, 140) : undefined,
          preheaderId: body.preheaderId ? String(body.preheaderId).slice(0, 140) : undefined,
          preheaderEn: body.preheaderEn ? String(body.preheaderEn).slice(0, 140) : undefined,
          titleId,
          titleEn,
          bodyId,
          bodyEn,
          details: safeDetails,
          ctaLabelId: body.ctaLabelId ? String(body.ctaLabelId).slice(0, 64) : undefined,
          ctaLabelEn: body.ctaLabelEn ? String(body.ctaLabelEn).slice(0, 64) : undefined,
          ctaUrl: body.ctaUrl ? String(body.ctaUrl).slice(0, 256) : undefined,
          securityTip: typeof body.securityTip === 'boolean' ? body.securityTip : undefined,
          unsubscribeUrl,
          attachments: attachmentCheck.attachments,
          env,
        });
        const result = await dispatchCfEmail(env, msg);
        if (!result.sent) {
          const status = result.reason === 'UNAVAILABLE' ? 503 : 502;
          return json(
            {
              ok: false,
              error: result.reason === 'UNAVAILABLE' ? 'EMAIL_SERVICE_UNAVAILABLE' : 'EMAIL_SEND_FAILED',
            },
            status
          );
        }
        return json({
          ok: true,
          from: msg?.from,
          fromName: msg?.fromName,
          to: msg?.to,
          category,
          attachmentCount: attachmentCheck.attachments.length,
        });
      }

      // Cross-subdomain subscription sync for "Subscribe" buttons on vz.gay & sibling VZ apps
      if (path === '/internal/v1/notifications/subscription' && request.method === 'POST') {
        await ensureDashboardSchema(env);
        const body = (await request.json()) as {
          ownerSub?: string;
          email?: string;
          category?: string;
          subscribed?: boolean;
        };
        const category = body.category;
        if (!category || !isOptionalSubscriptionCategory(category)) {
          return json({ ok: false, error: 'INVALID_CATEGORY' }, 400);
        }
        const subscribed = body.subscribed !== false;
        const ownerSub = String(body.ownerSub ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        if (!ownerSub && !email) {
          return json({ ok: false, error: 'MISSING_IDENTIFIER' }, 400);
        }
        const column = category === 'promo' ? 'email_pref_promo' : 'email_pref_news';
        if (ownerSub) {
          await env.DASHBOARD_DB.prepare(
            `UPDATE dashboard_profiles SET ${column} = ?, updated_at = CURRENT_TIMESTAMP WHERE owner_sub = ?`
          )
            .bind(subscribed ? 1 : 0, ownerSub)
            .run();
        } else {
          await env.DASHBOARD_DB.prepare(
            `UPDATE dashboard_profiles SET ${column} = ?, updated_at = CURRENT_TIMESTAMP WHERE LOWER(primary_email) = ?`
          )
            .bind(subscribed ? 1 : 0, email)
            .run();
        }
        return json({ ok: true, category, subscribed });
      }

      if (path === '/internal/v1/connected-apps/record' && request.method === 'POST') {
        const body = (await request.json()) as {
          ownerSub?: string;
          userId?: string;
          clientId?: string;
          appName?: string;
          appDomain?: string;
          appCategory?: string;
          scopes?: string[];
        };
        const ownerSub = String(body.ownerSub ?? body.userId ?? '').trim();
        const appClientId = String(body.clientId ?? '').trim().slice(0, 80);
        if (!ownerSub || !appClientId) {
          return json({ ok: false, error: 'INVALID_REQUEST' }, 400);
        }
        const appDomain = String(body.appDomain ?? '')
          .trim()
          .replace(/^https?:\/\//i, '')
          .replace(/\/.*$/, '')
          .toLowerCase()
          .slice(0, 120);
        const appName = String(body.appName ?? appClientId).trim().slice(0, 100);
        const appCategory =
          body.appCategory === 'third_party' ||
          (appDomain &&
            appDomain !== 'vz.gay' &&
            !appDomain.endsWith('.vz.gay') &&
            appDomain !== 'imy.li' &&
            !appDomain.endsWith('.imy.li'))
            ? 'third_party'
            : 'ecosystem';
        const scopesList =
          Array.isArray(body.scopes) && body.scopes.length > 0
            ? body.scopes.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
            : ['openid', 'profile', 'email'];
        await env.DASHBOARD_DB.prepare(
          `INSERT INTO user_connected_apps (id, owner_sub, client_id, app_name, app_domain, app_category, scopes_json, granted_at, last_used_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL)
           ON CONFLICT(owner_sub, client_id) DO UPDATE SET
             app_name = excluded.app_name,
             app_domain = excluded.app_domain,
             app_category = excluded.app_category,
             scopes_json = excluded.scopes_json,
             last_used_at = CURRENT_TIMESTAMP,
             revoked_at = NULL`
        )
          .bind(
            `app_${randomToken(8)}`,
            ownerSub,
            appClientId,
            appName,
            appDomain || 'vz.gay',
            appCategory,
            JSON.stringify(scopesList)
          )
          .run();
        return json({ ok: true });
      }

      return json({ ok: false, error: 'NOT_FOUND' }, 404);
    }

    // ------------------------------------------------------------------------
    // 2. Public R2 Avatar Delivery (`GET /api/avatar/:sub/:key`)
    // ------------------------------------------------------------------------
    if (path.startsWith('/api/avatar/') && request.method === 'GET') {
      const rest = path.slice('/api/avatar/'.length);
      const segments = rest.split('/').map(decodeURIComponent);
      if (segments.length !== 2 || !segments[0] || !segments[1] || segments.some((s) => s.includes('..'))) {
        return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
      }
      if (!env.AVATARS_R2) {
        return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
      }
      const obj = await env.AVATARS_R2.get(`avatars/${segments[0]}/${segments[1]}`);
      if (!obj || !obj.body) {
        return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
      }
      return new Response(obj.body, {
        status: 200,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Security-Policy': "default-src 'none'",
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // ------------------------------------------------------------------------
    // 2b. Public One-Click Email Unsubscribe (RFC 8058 GET + POST)
    // ------------------------------------------------------------------------
    if (
      path === '/api/notifications/unsubscribe' &&
      (request.method === 'GET' || request.method === 'POST')
    ) {
      await ensureDashboardSchema(env);
      const token = url.searchParams.get('token') || '';
      const secret = getEmailSigningSecret(env);
      const verified = secret
        ? await verifyUnsubscribeToken({ token, secret })
        : ({ valid: false, reason: 'INVALID_SIGNATURE' } as const);

      if (!verified.valid) {
        if (request.method === 'POST') {
          return json({ ok: false, error: 'INVALID_UNSUBSCRIBE_TOKEN' }, 400);
        }
        const html = renderUnsubscribeHtmlPage({
          locale: 'id',
          success: false,
          dashboardUrl: `${env.APP_URL || url.origin}/?section=data`,
        });
        return new Response(html, {
          status: 400,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS,
          },
        });
      }

      const column = verified.category === 'promo' ? 'email_pref_promo' : 'email_pref_news';
      await env.DASHBOARD_DB.prepare(
        `UPDATE dashboard_profiles SET ${column} = 0, updated_at = CURRENT_TIMESTAMP WHERE owner_sub = ?`
      )
        .bind(verified.ownerSub)
        .run();

      const profileRow = await env.DASHBOARD_DB.prepare(
        `SELECT preferred_locale FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
      )
        .bind(verified.ownerSub)
        .first<{ preferred_locale: string | null }>();
      const userLocale: NotificationLocale = profileRow?.preferred_locale === 'en' ? 'en' : 'id';

      await logActivity(
        env,
        verified.ownerSub,
        'email_unsubscribe',
        `Berhenti berlangganan email ${resolveNotificationSenderName(verified.category, 'id')}`,
        `Unsubscribed from ${resolveNotificationSenderName(verified.category, 'en')} emails`,
        request
      );

      if (request.method === 'POST') {
        return json({ ok: true, category: verified.category, subscribed: false });
      }
      const html = renderUnsubscribeHtmlPage({
        locale: userLocale,
        category: verified.category,
        success: true,
        dashboardUrl: `${env.APP_URL || url.origin}/?section=data`,
      });
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          ...SECURITY_HEADERS,
        },
      });
    }

    // ------------------------------------------------------------------------
    // 3. OIDC PKCE Client Flow against `accounts.vz.gay`
    // ------------------------------------------------------------------------
    if (path === '/api/auth/login-url' && request.method === 'GET') {
      const state = randomToken(24);
      const nonce = randomToken(16);
      const codeVerifier = generatePkceVerifier(64);
      await env.DASHBOARD_KV.put(
        `oidc_pkce:${state}`,
        JSON.stringify({ codeVerifier, nonce, redirectUri }),
        { expirationTtl: 600 }
      );
      const authorizeUrl = await buildAccountsAuthorizeUrl({
        accountsOrigin: accountsIssuer,
        clientId,
        redirectUri,
        scope,
        state,
        codeVerifier,
        nonce,
      });
      return json({ ok: true, authorizeUrl });
    }

    if (path === '/auth/callback' && request.method === 'GET') {
      try {
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        if (!code || !state) {
          return Response.redirect(`${url.origin}/?auth_error=missing_code`, 302);
        }
        const pkceRaw = await env.DASHBOARD_KV.get(`oidc_pkce:${state}`);
        await env.DASHBOARD_KV.delete(`oidc_pkce:${state}`);
        if (!pkceRaw) {
          return Response.redirect(`${url.origin}/?auth_error=state_expired`, 302);
        }
        const pkce = JSON.parse(pkceRaw) as { codeVerifier: string; redirectUri: string };

        const tokenEndpoint = env.VZACCOUNTS
          ? 'https://vzaccounts.internal/oauth/token'
          : `${accountsIssuer}/oauth/token`;
        const fetcher = env.VZACCOUNTS ? env.VZACCOUNTS.fetch.bind(env.VZACCOUNTS) : fetch;

        const tokenResp = await fetcher(tokenEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'authorization_code',
            client_id: clientId,
            code,
            redirect_uri: pkce.redirectUri,
            code_verifier: pkce.codeVerifier,
          }),
        });
        if (!tokenResp.ok) {
          const errText = await tokenResp.text().catch(() => '');
          console.error('[vzdashboard] token exchange failed:', tokenResp.status, errText);
          return Response.redirect(`${url.origin}/?auth_error=token_exchange_failed`, 302);
        }
        const tokenData = (await tokenResp.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return Response.redirect(`${url.origin}/?auth_error=invalid_token`, 302);
        }

        const userinfoEndpoint = env.VZACCOUNTS
          ? 'https://vzaccounts.internal/oauth/userinfo'
          : `${accountsIssuer}/oauth/userinfo`;
        const uiResp = await fetcher(userinfoEndpoint, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (!uiResp.ok) {
          const errText = await uiResp.text().catch(() => '');
          console.error('[vzdashboard] userinfo failed:', uiResp.status, errText);
          return Response.redirect(`${url.origin}/?auth_error=userinfo_failed`, 302);
        }
        const claims = (await uiResp.json()) as {
          sub?: string;
          preferred_username?: string;
          vz_mail?: string;
          vz_mail_activated?: boolean;
          one_time_username_eligible?: boolean;
          email?: string;
          name?: string;
          given_name?: string;
          middle_name?: string;
          family_name?: string;
          birthdate?: string;
          gender?: string;
        };

        if (!claims.sub) {
          return Response.redirect(`${url.origin}/?auth_error=invalid_userinfo`, 302);
        }

        const resolvedUsername = (
          claims.preferred_username ||
          (claims.email ? claims.email.split('@')[0] : '') ||
          claims.sub
        ).trim();
        const resolvedVzMail = (claims.vz_mail || `${resolvedUsername}@imy.li`).trim();
        const resolvedPrimaryEmail = (claims.email || resolvedVzMail).trim();
        const resolvedFirstName = (claims.given_name || claims.name || resolvedUsername).trim();
        const resolvedMiddleName = (claims.middle_name || '').trim();
        const resolvedLastName = (claims.family_name || '').trim();
        const resolvedDisplayName = (
          claims.name ||
          [resolvedFirstName, resolvedMiddleName, resolvedLastName].filter(Boolean).join(' ') ||
          resolvedUsername
        ).trim();
        const resolvedBirthDate = (claims.birthdate || '2000-01-01').trim();
        const resolvedGender = (claims.gender || 'prefer_not_to_say').trim();

        const vzMailActivatedInt = claims.vz_mail_activated ? 1 : 0;
        const oneTimeEligibleInt = claims.one_time_username_eligible ? 1 : 0;

        await Promise.all([ensureDashboardSchema(env), ensureBillingSchema(env)]);

        // Upsert dashboard profile & default public profile settings keyed by permanent owner_sub
        await env.DASHBOARD_DB.prepare(
          `INSERT INTO dashboard_profiles (
            owner_sub, username, vz_mail, vz_mail_activated, vz_mail_activated_at,
            one_time_username_eligible, primary_email, display_name,
            first_name, middle_name, last_name, birth_date, gender
          ) VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(owner_sub) DO UPDATE SET
            username = excluded.username,
            vz_mail = excluded.vz_mail,
            vz_mail_activated = excluded.vz_mail_activated,
            vz_mail_activated_at = CASE
              WHEN excluded.vz_mail_activated = 1 THEN COALESCE(dashboard_profiles.vz_mail_activated_at, CURRENT_TIMESTAMP)
              ELSE dashboard_profiles.vz_mail_activated_at
            END,
            one_time_username_eligible = excluded.one_time_username_eligible,
            primary_email = excluded.primary_email,
            updated_at = CURRENT_TIMESTAMP`
        )
          .bind(
            claims.sub,
            resolvedUsername,
            resolvedVzMail,
            vzMailActivatedInt,
            vzMailActivatedInt,
            oneTimeEligibleInt,
            resolvedPrimaryEmail,
            resolvedDisplayName,
            resolvedFirstName,
            resolvedMiddleName,
            resolvedLastName,
            resolvedBirthDate,
            resolvedGender
          )
          .run();

        await env.DASHBOARD_DB.prepare(
          `INSERT OR IGNORE INTO public_profile_settings (owner_sub, public_slug) VALUES (?, ?)`
        )
          .bind(claims.sub, resolvedUsername)
          .run();

        const deviceSessionId = `dev_${randomToken(10)}`;
        const ua = (request.headers.get('User-Agent') || 'Web Browser').slice(0, 80);
        await env.DASHBOARD_DB.prepare(
          `INSERT INTO user_device_sessions (id, owner_sub, device_name, device_type, browser_os, location_label, ip_masked, is_current)
           VALUES (?, ?, ?, 'desktop', ?, 'Indonesia', '•••.•••.•••', 1)`
        )
          .bind(deviceSessionId, claims.sub, 'Perangkat Web', ua)
          .run();

        await env.DASHBOARD_DB.prepare(
          `INSERT INTO user_connected_apps (id, owner_sub, client_id, app_name, app_domain, app_category, scopes_json, granted_at, last_used_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, 'ecosystem', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL)
           ON CONFLICT(owner_sub, client_id) DO UPDATE SET
             last_used_at = CURRENT_TIMESTAMP,
             revoked_at = NULL`
        )
          .bind(
            `app_${randomToken(8)}`,
            claims.sub,
            clientId,
            'Akun VZ',
            'myaccount.vz.gay',
            JSON.stringify(scope.split(/\s+/).filter(Boolean))
          )
          .run();

        const sessionToken = randomToken(32);
        const sessionPayload: DashboardSession = {
          ownerSub: claims.sub,
          username: resolvedUsername,
          vzMail: resolvedVzMail,
          primaryEmail: resolvedPrimaryEmail,
          sessionId: deviceSessionId,
          createdAt: Date.now(),
          expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 14,
        };
        await env.DASHBOARD_KV.put(
          `dash_sess:${await sha256Hex(sessionToken)}`,
          JSON.stringify(sessionPayload),
          { expirationTtl: 60 * 60 * 24 * 14 }
        );

        ctx.waitUntil(
          Promise.all([
            logActivity(
              env,
              claims.sub,
              'sign_in',
              'Masuk ke dasbor Akun VZ',
              'Signed in to VZ Account dashboard',
              request
            ),
            (async () => {
              if (!env.SEND_EMAIL || !isValidNotificationRecipient(resolvedPrimaryEmail)) return;
              const existingLocale = await env.DASHBOARD_DB.prepare(
                `SELECT preferred_locale FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
              )
                .bind(claims.sub)
                .first<{ preferred_locale: string | null }>()
                .catch(() => null);
              const msg = buildNotificationEmail({
                category: 'security',
                to: resolvedPrimaryEmail,
                locale: existingLocale?.preferred_locale === 'en' ? 'en' : 'id',
                displayName: resolvedDisplayName,
                username: resolvedUsername,
                titleId: 'Aktivitas masuk baru di Dasbor Akun VZ',
                titleEn: 'New sign-in to your VZ Account dashboard',
                bodyId:
                  'Kami mendeteksi sesi masuk baru ke Dasbor Akun VZ (myaccount.vz.gay) menggunakan akun Anda.',
                bodyEn:
                  'We detected a new sign-in session to your VZ Account dashboard (myaccount.vz.gay).',
                details: [
                  { labelId: 'Akun', labelEn: 'Account', value: `@${resolvedUsername}` },
                  { labelId: 'Perangkat / Browser', labelEn: 'Device / Browser', value: ua },
                  { labelId: 'Waktu (UTC)', labelEn: 'Time (UTC)', value: new Date().toISOString().replace('T', ' ').slice(0, 19) },
                ],
                ctaLabelId: 'Periksa Perangkat Aktif',
                ctaLabelEn: 'Review Active Devices',
                ctaUrl: 'https://myaccount.vz.gay/?section=devices',
                securityTip: true,
                env,
              });
              await dispatchCfEmail(env, msg);
            })(),
          ])
        );

        return new Response(null, {
          status: 302,
          headers: {
            Location: `${url.origin}/`,
            'Set-Cookie': buildSessionCookie(sessionToken),
            ...SECURITY_HEADERS,
          },
        });
      } catch (err) {
        console.error('[vzdashboard] /auth/callback unhandled error:', err);
        return Response.redirect(`${url.origin}/?auth_error=callback_failed`, 302);
      }
    }

    // ------------------------------------------------------------------------
    // 4. Authenticated Dashboard API (`/api/dashboard/*`)
    // ------------------------------------------------------------------------
    if (path.startsWith('/api/dashboard/')) {
      try {
        if (!isSameOriginMutationAllowed(request, url)) {
          return json({ ok: false, error: 'FORBIDDEN' }, 403);
        }
        await ensureDashboardSchema(env);

      if (path === '/api/dashboard/me' && request.method === 'GET') {
        const session = await getSession(env, request);
        if (!session) {
          return json({
            authenticated: false,
            accountsUrl: accountsIssuer,
            oidcClientId: clientId,
            user: null,
          });
        }
        const user = await loadFullDashboardUser(env, session);
        return json({
          authenticated: true,
          accountsUrl: accountsIssuer,
          oidcClientId: clientId,
          user,
        });
      }

      const session = await getSession(env, request);
      if (!session) {
        return json({ ok: false, error: 'UNAUTHORIZED' }, 401);
      }

      if (path === '/api/dashboard/logout' && request.method === 'POST') {
        const token = readSessionToken(request);
        if (token) {
          await env.DASHBOARD_KV.delete(`dash_sess:${await sha256Hex(token)}`);
        }
        return json(
          { ok: true },
          200,
          { 'Set-Cookie': buildSessionCookie('', 0) }
        );
      }

      if (path === '/api/dashboard/profile' && request.method === 'PATCH') {
        await ensureDashboardSchema(env);
        const body = (await request.json()) as Record<string, unknown>;
        const firstName = String(body.firstName ?? '').trim().slice(0, 64);
        if (!firstName) return json({ ok: false, error: 'FIRST_NAME_REQUIRED' }, 400);
        const middleName = String(body.middleName ?? '').trim().slice(0, 64);
        const lastName = String(body.lastName ?? '').trim().slice(0, 64);
        const displayName =
          String(body.displayName ?? '').trim().slice(0, 80) ||
          [firstName, middleName, lastName].filter(Boolean).join(' ');
        const birthPlace = String(body.birthPlace ?? '').trim().slice(0, 80);
        let birthDate = String(body.birthDate ?? '').trim();
        if (birthDate) {
          const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
          if (!m) return json({ ok: false, error: 'INVALID_DATE' }, 400);
          const check = validateBirthDate(Number(m[3]), Number(m[2]), Number(m[1]));
          if (!check.valid) return json({ ok: false, error: check.reason }, 400);
          birthDate = check.isoDate;
        }
        const gender =
          body.gender === 'female' || body.gender === 'male' || body.gender === 'custom'
            ? body.gender
            : 'prefer_not_to_say';
        const customGender =
          gender === 'custom' ? String(body.customGender ?? '').trim().slice(0, 64) : '';
        const accountType =
          body.accountType === 'organization' || body.accountType === 'business'
            ? body.accountType
            : 'personal';

        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles
           SET display_name = ?, first_name = ?, middle_name = ?, last_name = ?,
               birth_place = ?, birth_date = ?, gender = ?, custom_gender = ?,
               account_type = ?, updated_at = CURRENT_TIMESTAMP
           WHERE owner_sub = ?`
        )
          .bind(
            displayName,
            firstName,
            middleName,
            lastName,
            birthPlace,
            birthDate || '2000-01-01',
            gender,
            customGender,
            accountType,
            session.ownerSub
          )
          .run();

        await logActivity(env, session.ownerSub, 'profile_update', 'Memperbarui info pribadi', 'Updated personal info', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'info',
          titleId: 'Info pribadi Akun VZ Anda diperbarui',
          titleEn: 'Your VZ Account personal info was updated',
          bodyId: 'Perubahan pada nama tampilan atau data profil pribadi Akun VZ Anda telah berhasil disimpan.',
          bodyEn: 'Changes to your VZ Account display name or personal profile details have been saved.',
          details: [
            { labelId: 'Nama tampilan', labelEn: 'Display name', value: displayName },
            { labelId: 'Jenis akun', labelEn: 'Account type', value: accountType },
          ],
          ctaLabelId: 'Lihat Info Pribadi',
          ctaLabelEn: 'View Personal Info',
          ctaUrl: 'https://myaccount.vz.gay/?section=personal',
          securityTip: false,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      // One-Time Username Claim (Single Source of Truth delegated to `vzaccounts` via Service Binding)
      if (path === '/api/dashboard/username/claim' && request.method === 'POST') {
        const body = (await request.json()) as { username?: string };
        const candidate = String(body.username ?? '').trim();
        const check = validateUsername(candidate);
        if (!check.valid) {
          return json({ ok: false, error: check.reason || 'INVALID_USERNAME' }, 400);
        }

        const rpc = await callAccountsInternalRpcDetailed<{
          ok: boolean;
          user?: {
            id: string;
            username: string;
            vzMail: string;
            vzMailActivated: boolean;
            oneTimeUsernameEligible: boolean;
            oneTimeUsernameClaimedAt: string;
          };
          retiredUsername?: string | null;
        }>(env, '/internal/v1/username/claim', {
          userId: session.ownerSub,
          username: check.normalized,
        });

        if (!rpc.available) {
          return json({ ok: false, error: 'ACCOUNTS_SYNC_UNAVAILABLE' }, 503);
        }
        if (!rpc.ok || !rpc.data?.ok || !rpc.data.user) {
          return json(
            { ok: false, error: rpc.data?.error || 'DEFAULT' },
            rpc.status >= 400 ? rpc.status : 400
          );
        }

        const claimed = rpc.data.user;
        if (rpc.data.retiredUsername) {
          await env.DASHBOARD_DB.prepare(
            `INSERT OR IGNORE INTO profile_slug_tombstones (slug, owner_sub, replaced_by_slug, reason)
             VALUES (?, ?, ?, 'username_claimed')`
          )
            .bind(rpc.data.retiredUsername, session.ownerSub, claimed.username)
            .run();
        }

        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles
           SET username = ?, vz_mail = ?,
               one_time_username_eligible = 0,
               one_time_username_claimed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE owner_sub = ?`
        )
          .bind(claimed.username, claimed.vzMail, session.ownerSub)
          .run();

        // Keep active KV session in sync with newly claimed username & reserved @imy.li
        const rawTok = readSessionToken(request);
        if (rawTok) {
          const updatedSession: DashboardSession = {
            ...session,
            username: claimed.username,
            vzMail: claimed.vzMail,
          };
          await env.DASHBOARD_KV.put(
            `dash_sess:${await sha256Hex(rawTok)}`,
            JSON.stringify(updatedSession),
            { expirationTtl: 60 * 60 * 24 * 14 }
          );
          session.username = claimed.username;
          session.vzMail = claimed.vzMail;
        }

        await logActivity(
          env,
          session.ownerSub,
          'username_claim',
          `Mengklaim nama pengguna permanen @${claimed.username}`,
          `Claimed permanent username @${claimed.username}`,
          request
        );
        queueUserNotificationEmail(ctx, env, session, {
          category: 'info',
          titleId: `Nama pengguna permanen @${claimed.username} aktif`,
          titleEn: `Permanent username @${claimed.username} is now active`,
          bodyId:
            'Klaim satu kali nama pengguna permanen Anda berhasil. Alamat VZ Mail yang dicadangkan juga telah diperbarui otomatis.',
          bodyEn:
            'Your one-time permanent username claim succeeded. Your reserved VZ Mail address has also been updated automatically.',
          details: [
            { labelId: 'Nama pengguna baru', labelEn: 'New username', value: `@${claimed.username}` },
            { labelId: 'Alamat VZ Mail', labelEn: 'VZ Mail address', value: claimed.vzMail },
          ],
          ctaLabelId: 'Kelola Identitas Akun',
          ctaLabelEn: 'Manage Account Identity',
          ctaUrl: 'https://myaccount.vz.gay/?section=personal',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      // Explicit Opt-In VZ Mail (@imy.li) Activation delegated to `vzaccounts`
      if (path === '/api/dashboard/vzmail/activate' && request.method === 'POST') {
        const body = (await request.json()) as { acceptTerms?: boolean };
        const currentProfile = await env.DASHBOARD_DB.prepare(
          `SELECT vz_mail_activated FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{ vz_mail_activated: number }>();

        const decision = evaluateVzMailActivationRequest({
          alreadyActivated: Boolean(currentProfile?.vz_mail_activated),
          acceptTerms: body.acceptTerms === true,
        });
        if (!decision.allowed) {
          return json({ ok: false, error: decision.reason || 'VZMAIL_CONSENT_REQUIRED' }, 400);
        }

        const rpc = await callAccountsInternalRpcDetailed<{
          ok: boolean;
          vzMail?: string;
          vzMailActivated?: boolean;
          vzMailActivatedAt?: string;
        }>(env, '/internal/v1/mail/activate', {
          userId: session.ownerSub,
          acceptTerms: true,
        });

        if (!rpc.available) {
          return json({ ok: false, error: 'ACCOUNTS_SYNC_UNAVAILABLE' }, 503);
        }
        if (!rpc.ok || !rpc.data?.ok) {
          return json(
            { ok: false, error: rpc.data?.error || 'DEFAULT' },
            rpc.status >= 400 ? rpc.status : 400
          );
        }

        const activatedAt = rpc.data.vzMailActivatedAt || new Date().toISOString();
        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles
           SET vz_mail_activated = 1,
               vz_mail_activated_at = COALESCE(vz_mail_activated_at, ?),
               updated_at = CURRENT_TIMESTAMP
           WHERE owner_sub = ?`
        )
          .bind(activatedAt, session.ownerSub)
          .run();

        await logActivity(
          env,
          session.ownerSub,
          'vzmail_activate',
          `Mengaktifkan kotak masuk VZ Mail (${rpc.data.vzMail || session.vzMail})`,
          `Activated VZ Mail inbox (${rpc.data.vzMail || session.vzMail})`,
          request
        );
        queueUserNotificationEmail(ctx, env, session, {
          category: 'info',
          titleId: `Kotak masuk VZ Mail (${rpc.data.vzMail || session.vzMail}) telah aktif`,
          titleEn: `Your VZ Mail inbox (${rpc.data.vzMail || session.vzMail}) is now active`,
          bodyId:
            'Kotak masuk VZ Mail Anda kini resmi aktif dan siap digunakan untuk mengirim serta menerima pesan di mail.vz.gay.',
          bodyEn:
            'Your VZ Mail inbox is now officially active and ready to send and receive messages at mail.vz.gay.',
          details: [
            { labelId: 'Alamat VZ Mail', labelEn: 'VZ Mail address', value: rpc.data.vzMail || session.vzMail },
          ],
          ctaLabelId: 'Buka VZ Mail',
          ctaLabelEn: 'Open VZ Mail',
          ctaUrl: 'https://mail.vz.gay',
          securityTip: false,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/avatar' && request.method === 'POST') {
        const contentLength = Number(request.headers.get('Content-Length') || '0');
        if (contentLength > AVATAR_MAX_BYTES) {
          return json({ ok: false, error: 'AVATAR_TOO_LARGE' }, 413);
        }
        const bytes = new Uint8Array(await request.arrayBuffer());
        const validation = detectAvatarMimeAndValidate(bytes);
        if (!validation.valid || !validation.mime) {
          return json({ ok: false, error: validation.reason || 'AVATAR_UNSUPPORTED_FORMAT' }, 400);
        }
        const ext = validation.mime.split('/')[1];
        const fileKey = `${randomToken(12)}.${ext}`;
        if (env.AVATARS_R2) {
          await env.AVATARS_R2.put(`avatars/${session.ownerSub}/${fileKey}`, bytes, {
            httpMetadata: {
              contentType: validation.mime,
              cacheControl: 'public, max-age=31536000, immutable',
            },
          });
        }
        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles
           SET avatar_r2_key = ?, avatar_content_type = ?, avatar_updated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE owner_sub = ?`
        )
          .bind(fileKey, validation.mime, session.ownerSub)
          .run();

        await logActivity(env, session.ownerSub, 'avatar_update', 'Memperbarui foto profil', 'Updated profile picture', request);
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/avatar' && request.method === 'DELETE') {
        const existing = await env.DASHBOARD_DB.prepare(
          `SELECT avatar_r2_key FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{ avatar_r2_key: string | null }>();
        if (existing?.avatar_r2_key && env.AVATARS_R2) {
          await env.AVATARS_R2.delete(`avatars/${session.ownerSub}/${existing.avatar_r2_key}`);
        }
        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles SET avatar_r2_key = NULL, avatar_content_type = NULL, updated_at = CURRENT_TIMESTAMP WHERE owner_sub = ?`
        )
          .bind(session.ownerSub)
          .run();
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/billing' && request.method === 'PUT') {
        await Promise.all([ensureDashboardSchema(env), ensureBillingSchema(env)]);
        const body = (await request.json()) as Record<string, unknown>;
        const check = validateBillingProfile(body);
        if (!check.valid) {
          const firstErr = Object.values(check.errors)[0] || 'DEFAULT';
          return json({ ok: false, error: firstErr, fieldErrors: check.errors }, 400);
        }
        const b = check.sanitized;
        await getBillingDb(env)
          .prepare(
            `INSERT INTO user_billing_profiles (
            owner_sub, company_name, address_line1, address_line2, city, state_province,
            postal_code, country_code, billing_phone, tax_id, preferred_currency,
            paperless_receipt_default, auto_renew_default, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(owner_sub) DO UPDATE SET
            company_name = excluded.company_name,
            address_line1 = excluded.address_line1,
            address_line2 = excluded.address_line2,
            city = excluded.city,
            state_province = excluded.state_province,
            postal_code = excluded.postal_code,
            country_code = excluded.country_code,
            billing_phone = excluded.billing_phone,
            tax_id = excluded.tax_id,
            preferred_currency = excluded.preferred_currency,
            paperless_receipt_default = excluded.paperless_receipt_default,
            auto_renew_default = excluded.auto_renew_default,
            updated_at = CURRENT_TIMESTAMP`
        )
          .bind(
            session.ownerSub,
            b.companyName,
            b.addressLine1,
            b.addressLine2,
            b.city,
            b.stateProvince,
            b.postalCode,
            b.countryCode,
            b.billingPhone,
            b.taxId,
            b.preferredCurrency,
            b.paperlessReceiptDefault ? 1 : 0,
            b.autoRenewDefault ? 1 : 0
          )
          .run();

        await logActivity(env, session.ownerSub, 'billing_update', 'Memperbarui profil penagihan VZ Pay', 'Updated VZ Pay billing profile', request);
        if (env.SEND_EMAIL) {
          ctx.waitUntil(
            (async () => {
              const recipient = await getNotificationRecipientContext(env, session);
              if (!isValidNotificationRecipient(recipient.to)) return;
              const msg = buildBillingUpdatedEmail({
                to: recipient.to,
                locale: recipient.locale,
                displayName: recipient.displayName,
                username: recipient.username,
                companyName: b.companyName,
                city: b.city,
                countryCode: b.countryCode,
                preferredCurrency: b.preferredCurrency,
                paperlessReceiptDefault: b.paperlessReceiptDefault,
                autoRenewDefault: b.autoRenewDefault,
                env,
              });
              await dispatchCfEmail(env, msg);
            })()
          );
        }
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/services/overview' && request.method === 'GET') {
        await Promise.all([ensureDashboardSchema(env), ensureBillingSchema(env)]);
        const profile = await env.DASHBOARD_DB.prepare(
          `SELECT legacy_auth0_sub, vz_mail, vz_mail_activated, primary_email FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{
            legacy_auth0_sub: string | null;
            vz_mail: string | null;
            vz_mail_activated: number | null;
            primary_email: string | null;
          }>();
        const pub = await env.DASHBOARD_DB.prepare(
          `SELECT public_slug FROM public_profile_settings WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{ public_slug: string | null }>();
        const bill = await getBillingDb(env)
          .prepare(`SELECT city, preferred_currency FROM user_billing_profiles WHERE owner_sub = ? LIMIT 1`)
          .bind(session.ownerSub)
          .first<{ city: string | null; preferred_currency: string | null }>();

        const snapshots = await aggregateUserEcosystemOverview(env, {
          vzSub: session.ownerSub,
          legacyAuth0Sub: profile?.legacy_auth0_sub ?? null,
          primaryEmail: profile?.primary_email || session.primaryEmail,
          vzMail: profile?.vz_mail || session.vzMail,
          vzMailActivated: Boolean(profile?.vz_mail_activated),
          publicSlug: pub?.public_slug || session.username,
          billingCity: bill?.city || '',
          billingCurrency: bill?.preferred_currency === 'USD' ? 'USD' : 'IDR',
        });

        return json({
          ok: true,
          refreshedAt: new Date().toISOString(),
          snapshots,
        });
      }

      if (path === '/api/dashboard/public-profile' && request.method === 'PATCH') {
        const body = (await request.json()) as Record<string, unknown>;
        const current = await env.DASHBOARD_DB.prepare(
          `SELECT public_slug FROM public_profile_settings WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{ public_slug: string }>();

        const currentSlug = current?.public_slug || session.username;
        const candidateSlug = String(body.publicSlug ?? currentSlug);
        const normalizedCandidate = sanitizePublicSlug(candidateSlug);

        let existingOwner: string | null = null;
        let tombstone = null;
        if (normalizedCandidate && normalizedCandidate !== sanitizePublicSlug(currentSlug)) {
          const activeRow = await env.DASHBOARD_DB.prepare(
            `SELECT owner_sub FROM public_profile_settings WHERE public_slug = ? LIMIT 1`
          )
            .bind(normalizedCandidate)
            .first<{ owner_sub: string }>();
          existingOwner = activeRow?.owner_sub ?? null;

          const tombRow = await env.DASHBOARD_DB.prepare(
            `SELECT slug, owner_sub, replaced_by_slug, reason, retired_at FROM profile_slug_tombstones WHERE slug = ? LIMIT 1`
          )
            .bind(normalizedCandidate)
            .first<Record<string, string | null>>();
          if (tombRow) {
            tombstone = {
              slug: String(tombRow.slug),
              ownerSub: String(tombRow.owner_sub),
              replacedBySlug: tombRow.replaced_by_slug ? String(tombRow.replaced_by_slug) : null,
              reason: (tombRow.reason as 'renamed' | 'username_claimed' | 'deleted') || 'renamed',
              retiredAt: String(tombRow.retired_at),
            };
          }
        }

        const slugCheck = canClaimPublicSlug({
          candidateSlug,
          actorSub: session.ownerSub,
          currentSlug,
          existingActiveOwnerSub: existingOwner,
          tombstone,
        });
        if (!slugCheck.allowed) {
          return json({ ok: false, error: slugCheck.reason || 'INVALID_CHARS' }, 400);
        }

        const urlCheck = sanitizePublicUrl(body.websiteUrl);
        if (!urlCheck.valid) {
          return json({ ok: false, error: 'INVALID_URL' }, 400);
        }

        const visibility =
          body.visibility === 'unlisted' || body.visibility === 'private' ? body.visibility : 'public';
        const showBirthdayMode =
          body.showBirthdayMode === 'day_month' || body.showBirthdayMode === 'full'
            ? body.showBirthdayMode
            : 'hidden';

        if (slugCheck.normalized !== sanitizePublicSlug(currentSlug)) {
          await env.DASHBOARD_DB.prepare(
            `INSERT OR IGNORE INTO profile_slug_tombstones (slug, owner_sub, replaced_by_slug, reason)
             VALUES (?, ?, ?, 'renamed')`
          )
            .bind(sanitizePublicSlug(currentSlug), session.ownerSub, slugCheck.normalized)
            .run();
        }

        await env.DASHBOARD_DB.prepare(
          `INSERT INTO public_profile_settings (
            owner_sub, public_slug, visibility, allow_search_indexing, allow_verified_public_directory,
            headline, bio, location, website_url, show_avatar, show_bio, show_social_links,
            show_ecosystem_badges, show_vz_mail, show_birthday_mode, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(owner_sub) DO UPDATE SET
            public_slug = excluded.public_slug,
            visibility = excluded.visibility,
            allow_search_indexing = excluded.allow_search_indexing,
            allow_verified_public_directory = excluded.allow_verified_public_directory,
            headline = excluded.headline,
            bio = excluded.bio,
            location = excluded.location,
            website_url = excluded.website_url,
            show_avatar = excluded.show_avatar,
            show_bio = excluded.show_bio,
            show_social_links = excluded.show_social_links,
            show_ecosystem_badges = excluded.show_ecosystem_badges,
            show_vz_mail = excluded.show_vz_mail,
            show_birthday_mode = excluded.show_birthday_mode,
            updated_at = CURRENT_TIMESTAMP`
        )
          .bind(
            session.ownerSub,
            slugCheck.normalized,
            visibility,
            body.allowSearchIndexing ? 1 : 0,
            body.allowVerifiedPublicDirectory ? 1 : 0,
            String(body.headline ?? '').trim().slice(0, 100),
            String(body.bio ?? '').trim().slice(0, 280),
            String(body.location ?? '').trim().slice(0, 80),
            urlCheck.url,
            body.showAvatar !== false ? 1 : 0,
            body.showBio !== false ? 1 : 0,
            body.showSocialLinks !== false ? 1 : 0,
            body.showEcosystemBadges !== false ? 1 : 0,
            body.showVzMail ? 1 : 0,
            showBirthdayMode
          )
          .run();

        await logActivity(env, session.ownerSub, 'privacy_update', 'Memperbarui privasi & profil publik', 'Updated public profile & privacy', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'privacy',
          titleId: 'Pengaturan privasi & profil publik diperbarui',
          titleEn: 'Public profile & privacy settings updated',
          bodyId: 'Perubahan pada halaman profil publik (profile.vz.gay) dan preferensi privasi Anda telah disimpan.',
          bodyEn: 'Changes to your public profile (profile.vz.gay) and privacy preferences have been saved.',
          details: [
            { labelId: 'Alamat profil', labelEn: 'Profile URL', value: `https://profile.vz.gay/${slugCheck.normalized}` },
            { labelId: 'Visibilitas', labelEn: 'Visibility', value: visibility },
          ],
          ctaLabelId: 'Tinjau Privasi & Profil',
          ctaLabelEn: 'Review Privacy & Profile',
          ctaUrl: 'https://myaccount.vz.gay/?section=privacy',
          securityTip: false,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/security/password-toggle' && request.method === 'POST') {
        const body = (await request.json()) as { enabled?: boolean };
        if (typeof body.enabled !== 'boolean') return json({ ok: false, error: 'DEFAULT' }, 400);
        await callAccountsInternalRpc(env, '/internal/v1/security/password-toggle', {
          userId: session.ownerSub,
          enabled: body.enabled,
        });
        await logActivity(
          env,
          session.ownerSub,
          'password_toggle',
          body.enabled ? 'Mengaktifkan login kata sandi' : 'Menonaktifkan login kata sandi (mode tanpa sandi)',
          body.enabled ? 'Enabled password sign-in' : 'Disabled password sign-in (passwordless mode)',
          request
        );
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: body.enabled
            ? 'Login dengan kata sandi diaktifkan'
            : 'Mode masuk tanpa sandi diaktifkan',
          titleEn: body.enabled
            ? 'Password sign-in was enabled'
            : 'Passwordless sign-in mode was enabled',
          bodyId: body.enabled
            ? 'Login menggunakan kata sandi pada Akun VZ Anda baru saja diaktifkan kembali.'
            : 'Login dengan kata sandi telah dinonaktifkan. Anda kini masuk melalui kode email atau kunci sandi.',
          bodyEn: body.enabled
            ? 'Password sign-in on your VZ Account has been re-enabled.'
            : 'Password sign-in has been disabled. You will now sign in using email codes or passkeys.',
          ctaLabelId: 'Periksa Keamanan Akun',
          ctaLabelEn: 'Check Account Security',
          ctaUrl: 'https://myaccount.vz.gay/?section=security',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/security/password-change' && request.method === 'POST') {
        const body = (await request.json()) as { newPassword?: string };
        if (!evaluatePasswordStrength(body.newPassword || '').valid) {
          return json({ ok: false, error: 'WEAK_PASSWORD' }, 400);
        }
        await logActivity(env, session.ownerSub, 'password_change', 'Mengubah kata sandi akun', 'Changed account password', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: 'Kata sandi Akun VZ Anda diubah',
          titleEn: 'Your VZ Account password was changed',
          bodyId: 'Kata sandi untuk Akun VZ Anda baru saja diperbarui.',
          bodyEn: 'The password for your VZ Account was just updated.',
          ctaLabelId: 'Tinjau Keamanan Akun',
          ctaLabelEn: 'Review Account Security',
          ctaUrl: 'https://myaccount.vz.gay/?section=security',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      // Live OAuth provider availability proxied centrally from `accounts.vz.gay` (`vzaccounts`)
      if (path === '/api/dashboard/social/config' && request.method === 'GET') {
        let rawConfig: unknown = null;
        try {
          const resp = env.VZACCOUNTS
            ? await env.VZACCOUNTS.fetch(`${accountsIssuer}/api/auth/social/config`, { method: 'GET' })
            : await fetch(`${accountsIssuer}/api/auth/social/config`, {
                method: 'GET',
                signal: AbortSignal.timeout(3000),
              });
          if (resp.ok) {
            rawConfig = await resp.json();
          }
        } catch {
          rawConfig = null;
        }
        return json({
          ok: true,
          accountsUrl: accountsIssuer,
          previewMode: false,
          providers: parseSocialProviderAvailability(rawConfig),
        });
      }

      // Unlink a third-party OAuth identity (delegated to `vzaccounts` Single Source of Truth)
      if (path.startsWith('/api/dashboard/social/') && request.method === 'DELETE') {
        const provider = decodeURIComponent(path.slice('/api/dashboard/social/'.length)).toLowerCase();
        if (!ALL_SOCIAL_PROVIDERS.includes(provider as OAuthSocialProvider) && provider !== 'auth0') {
          return json({ ok: false, error: 'DEFAULT' }, 400);
        }
        const currentUser = await loadFullDashboardUser(env, session);
        const guard = canUnlinkSocialProvider({
          passwordEnabled: currentUser.passwordEnabled,
          primaryEmailVerified: currentUser.primaryEmailVerified,
          passkeyCount: currentUser.passkeys.length,
          linkedSocialCount: currentUser.socialProviders.length,
        });
        if (!guard.allowed) {
          return json({ ok: false, error: guard.reason }, 400);
        }
        const rpc = await callAccountsInternalRpcDetailed<{ ok: boolean }>(
          env,
          '/internal/v1/security/social-unlink',
          { userId: session.ownerSub, provider }
        );
        if (!rpc.ok) {
          if (rpc.status === 404) {
            return json({ ok: false, error: 'SOCIAL_UNLINK_NOT_SUPPORTED' }, 501);
          }
          return json({ ok: false, error: rpc.data?.error || 'ACCOUNTS_SYNC_UNAVAILABLE' }, rpc.status >= 400 ? rpc.status : 502);
        }
        await logActivity(
          env,
          session.ownerSub,
          'social_unlink',
          `Memutuskan tautan akun ${provider}`,
          `Unlinked ${provider} account`,
          request
        );
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: `Tautan akun ${provider} diputuskan`,
          titleEn: `${provider} account unlinked`,
          bodyId: `Penyedia masuk pihak ketiga (${provider}) telah diputuskan dari Akun VZ Anda.`,
          bodyEn: `The third-party sign-in provider (${provider}) has been unlinked from your VZ Account.`,
          ctaLabelId: 'Periksa Akun Tertaut',
          ctaLabelEn: 'Review Linked Accounts',
          ctaUrl: 'https://myaccount.vz.gay/?section=security',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/devices/revoke-others' && request.method === 'POST') {
        await env.DASHBOARD_DB.prepare(
          `UPDATE user_device_sessions SET revoked = 1 WHERE owner_sub = ? AND id != ?`
        )
          .bind(session.ownerSub, session.sessionId)
          .run();
        await logActivity(env, session.ownerSub, 'devices_revoke_all', 'Mengeluarkan semua perangkat lain', 'Signed out of all other devices', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: 'Semua sesi perangkat lain telah dikeluarkan',
          titleEn: 'All other device sessions were signed out',
          bodyId: 'Seluruh sesi perangkat lain yang terhubung ke Akun VZ Anda telah dicabut.',
          bodyEn: 'All other device sessions connected to your VZ Account have been revoked.',
          ctaLabelId: 'Lihat Perangkat Anda',
          ctaLabelEn: 'View Your Devices',
          ctaUrl: 'https://myaccount.vz.gay/?section=devices',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path.startsWith('/api/dashboard/devices/') && request.method === 'DELETE') {
        const devId = decodeURIComponent(path.slice('/api/dashboard/devices/'.length));
        if (devId === session.sessionId) {
          return json({ ok: false, error: 'CANNOT_REVOKE_CURRENT_SESSION' }, 400);
        }
        await env.DASHBOARD_DB.prepare(
          `UPDATE user_device_sessions SET revoked = 1 WHERE id = ? AND owner_sub = ?`
        )
          .bind(devId, session.ownerSub)
          .run();
        await logActivity(env, session.ownerSub, 'device_revoke', 'Mengeluarkan satu sesi perangkat', 'Signed out a device session', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: 'Satu sesi perangkat telah dikeluarkan',
          titleEn: 'A device session was signed out',
          bodyId: 'Salah satu sesi perangkat pada Akun VZ Anda baru saja dikeluarkan melalui dasbor.',
          bodyEn: 'One of your VZ Account device sessions was just signed out from your dashboard.',
          ctaLabelId: 'Lihat Perangkat Anda',
          ctaLabelEn: 'View Your Devices',
          ctaUrl: 'https://myaccount.vz.gay/?section=devices',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path.startsWith('/api/dashboard/apps/') && request.method === 'DELETE') {
        const appClientId = decodeURIComponent(path.slice('/api/dashboard/apps/'.length));
        await env.DASHBOARD_DB.prepare(
          `UPDATE user_connected_apps SET revoked_at = CURRENT_TIMESTAMP WHERE client_id = ? AND owner_sub = ?`
        )
          .bind(appClientId, session.ownerSub)
          .run();
        await callAccountsInternalRpc(env, '/internal/v1/security/consent-revoke', {
          userId: session.ownerSub,
          clientId: appClientId,
        });
        await logActivity(env, session.ownerSub, 'app_revoke', 'Mencabut izin akses aplikasi terhubung', 'Revoked connected app access', request);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: 'Izin akses aplikasi terhubung dicabut',
          titleEn: 'Connected app access was revoked',
          bodyId: `Akses aplikasi terhubung (${appClientId}) ke Akun VZ Anda telah dicabut.`,
          bodyEn: `Access for connected app (${appClientId}) to your VZ Account has been revoked.`,
          ctaLabelId: 'Kelola Aplikasi Terhubung',
          ctaLabelEn: 'Manage Connected Apps',
          ctaUrl: 'https://myaccount.vz.gay/?section=apps',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      if (path === '/api/dashboard/preferences' && request.method === 'PATCH') {
        const body = (await request.json()) as {
          locale?: string;
          theme?: string;
          emailPromo?: boolean;
          emailNews?: boolean;
        };
        const currentRow = await env.DASHBOARD_DB.prepare(
          `SELECT preferred_locale, preferred_theme, email_pref_promo, email_pref_news FROM dashboard_profiles WHERE owner_sub = ? LIMIT 1`
        )
          .bind(session.ownerSub)
          .first<{
            preferred_locale: string | null;
            preferred_theme: string | null;
            email_pref_promo: number | null;
            email_pref_news: number | null;
          }>();

        const nextLocale =
          body.locale === 'en' || body.locale === 'id'
            ? body.locale
            : currentRow?.preferred_locale === 'en'
            ? 'en'
            : 'id';
        const nextTheme =
          body.theme === 'dark' || body.theme === 'light' || body.theme === 'system'
            ? body.theme
            : currentRow?.preferred_theme === 'dark' || currentRow?.preferred_theme === 'light'
            ? currentRow.preferred_theme
            : 'system';
        const nextPromo =
          typeof body.emailPromo === 'boolean'
            ? body.emailPromo
            : Boolean(currentRow?.email_pref_promo ?? 0);
        const nextNews =
          typeof body.emailNews === 'boolean'
            ? body.emailNews
            : currentRow?.email_pref_news == null
            ? true
            : Boolean(currentRow.email_pref_news);

        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles
           SET preferred_locale = ?, preferred_theme = ?, email_pref_promo = ?, email_pref_news = ?, updated_at = CURRENT_TIMESTAMP
           WHERE owner_sub = ?`
        )
          .bind(nextLocale, nextTheme, nextPromo ? 1 : 0, nextNews ? 1 : 0, session.ownerSub)
          .run();

        if (typeof body.emailPromo === 'boolean' || typeof body.emailNews === 'boolean') {
          await logActivity(
            env,
            session.ownerSub,
            'email_preferences_update',
            `Memperbarui preferensi email (Promo: ${nextPromo ? 'Aktif' : 'Nonaktif'}, Berita: ${nextNews ? 'Aktif' : 'Nonaktif'})`,
            `Updated email preferences (Promo: ${nextPromo ? 'On' : 'Off'}, News: ${nextNews ? 'On' : 'Off'})`,
            request
          );
        }
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      // Live transactional email test endpoint (rate-limited 3x / 10 min per user in KV)
      if (path === '/api/dashboard/notifications/test' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as { category?: string };
        const category: NotificationCategory = isValidNotificationCategory(body.category)
          ? body.category
          : 'info';

        const rlKey = `email_test_rl:${session.ownerSub}`;
        const currentCount = Number((await env.DASHBOARD_KV.get(rlKey)) || '0');
        if (currentCount >= 3) {
          return json({ ok: false, error: 'EMAIL_RATE_LIMITED' }, 429);
        }

        const recipient = await getNotificationRecipientContext(env, session);
        if (!isValidNotificationRecipient(recipient.to)) {
          return json({ ok: false, error: 'INVALID_EMAIL' }, 400);
        }
        const unsubscribeUrl = isOptionalSubscriptionCategory(category)
          ? await buildSignedUnsubscribeUrl(env, session.ownerSub, category)
          : undefined;

        const msg = buildTestNotificationEmail({
          category,
          to: recipient.to,
          locale: recipient.locale,
          displayName: recipient.displayName,
          username: recipient.username,
          unsubscribeUrl,
          env,
        });
        const result = await dispatchCfEmail(env, msg);
        if (!result.sent) {
          const status = result.reason === 'UNAVAILABLE' ? 503 : 502;
          return json(
            {
              ok: false,
              error: result.reason === 'UNAVAILABLE' ? 'EMAIL_SERVICE_UNAVAILABLE' : 'EMAIL_SEND_FAILED',
            },
            status
          );
        }
        await env.DASHBOARD_KV.put(rlKey, String(currentCount + 1), { expirationTtl: 600 });
        await logActivity(
          env,
          session.ownerSub,
          'email_test',
          `Mengirim email uji coba dari ${msg?.fromName || resolveNotificationSenderName(category, 'id')} (${resolveNotificationSender(category, env)})`,
          `Sent test notification email from ${msg?.fromName || resolveNotificationSenderName(category, 'en')} (${resolveNotificationSender(category, env)})`,
          request
        );
        return json({
          ok: true,
          category,
          sentFrom: msg?.from || resolveNotificationSender(category, env),
          sentFromName: msg?.fromName || resolveNotificationSenderName(category, recipient.locale),
          sentTo: recipient.to,
        });
      }

      if (path === '/api/dashboard/export' && request.method === 'GET') {
        const user = await loadFullDashboardUser(env, session);
        queueUserNotificationEmail(ctx, env, session, {
          category: 'privacy',
          titleId: 'Salinan data Akun VZ Anda telah diunduh',
          titleEn: 'Your VZ Account data copy was downloaded',
          bodyId: 'Arsip salinan data pribadi Akun VZ Anda baru saja diminta dan diunduh dari dasbor.',
          bodyEn: 'A portable copy of your VZ Account personal data was just requested and downloaded from your dashboard.',
          ctaLabelId: 'Buka Data & Pengaturan',
          ctaLabelEn: 'Open Data & Settings',
          ctaUrl: 'https://myaccount.vz.gay/?section=data',
          securityTip: true,
        });
        return json({ exportedAt: new Date().toISOString(), account: user });
      }

      if (path === '/api/dashboard/deactivate' && request.method === 'POST') {
        const body = (await request.json()) as { action?: 'request' | 'cancel'; confirmUsername?: string };
        if (body.action === 'cancel') {
          await env.DASHBOARD_DB.prepare(
            `UPDATE dashboard_profiles SET deactivation_requested_at = NULL WHERE owner_sub = ?`
          )
            .bind(session.ownerSub)
            .run();
          queueUserNotificationEmail(ctx, env, session, {
            category: 'account',
            titleId: 'Pengajuan penonaktifan Akun VZ dibatalkan',
            titleEn: 'VZ Account deactivation request cancelled',
            bodyId: 'Pengajuan penonaktifan Akun VZ Anda telah dibatalkan dan akun tetap aktif seperti biasa.',
            bodyEn: 'Your VZ Account deactivation request has been cancelled and your account remains active.',
            ctaLabelId: 'Buka Akun VZ',
            ctaLabelEn: 'Open VZ Account',
            ctaUrl: 'https://myaccount.vz.gay/',
            securityTip: true,
          });
          return json({ ok: true, user: await loadFullDashboardUser(env, session) });
        }
        if (String(body.confirmUsername ?? '').trim().toLowerCase() !== session.username.toLowerCase()) {
          return json({ ok: false, error: 'CONFIRMATION_MISMATCH' }, 400);
        }
        await env.DASHBOARD_DB.prepare(
          `UPDATE dashboard_profiles SET deactivation_requested_at = CURRENT_TIMESTAMP WHERE owner_sub = ?`
        )
          .bind(session.ownerSub)
          .run();
        queueUserNotificationEmail(ctx, env, session, {
          category: 'security',
          titleId: 'Pengajuan penonaktifan Akun VZ dicatat (masa tenggang 30 hari)',
          titleEn: 'VZ Account deactivation requested (30-day grace period)',
          bodyId:
            'Pengajuan penonaktifan Akun VZ Anda telah tercatat. Anda masih memiliki waktu 30 hari untuk membatalkannya kapan saja melalui menu Data & pengaturan.',
          bodyEn:
            'Your VZ Account deactivation request has been recorded. You have a 30-day grace period to cancel anytime from Data & settings.',
          ctaLabelId: 'Batalkan Penonaktifan',
          ctaLabelEn: 'Cancel Deactivation',
          ctaUrl: 'https://myaccount.vz.gay/?section=data',
          securityTip: true,
        });
        return json({ ok: true, user: await loadFullDashboardUser(env, session) });
      }

      // Silence unused helper warnings cleanly while keeping shared crypto/validation utilities available
      void [
        ALL_SOCIAL_PROVIDERS,
        buildTotpOtpauthUri,
        canUnlinkSocialProvider,
        generateBase32Secret,
        generateNumericOtp,
        generateRecoveryPhrase,
        generateTotpCode,
        isValidExternalEmail,
        validatePhoneNumber,
        validateUsername,
        verifyTotpCode,
      ];
      void (null as OAuthSocialProvider | null);

        return json({ ok: false, error: 'NOT_FOUND' }, 404);
      } catch (err) {
        console.error('[vzdashboard] /api/dashboard unhandled error:', path, err);
        return json({ ok: false, error: 'INTERNAL_ERROR' }, 500);
      }
    }

    // ------------------------------------------------------------------------
    // 5. Fallback: serve React SPA static assets with noindex & security headers
    // ------------------------------------------------------------------------
    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      headers.set(k, v);
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },

  async scheduled(_controller: CfScheduledController, env: Env): Promise<void> {
    try {
      await ensureDashboardSchema(env);
      await env.DASHBOARD_DB.prepare(
        `DELETE FROM dashboard_activity_logs WHERE created_at < datetime('now', '-90 days')`
      ).run();
    } catch (err) {
      console.error('[vzdashboard] scheduled cleanup error:', err);
    }
  },
};
