-- Cloudflare D1 Schema for VZ Account Dashboard (myaccount.vz.gay / vzdashboard)
-- Isolated from vzaccounts-db (accounts.vz.gay remains Single Source of Truth for auth credentials).
-- Apply via: npx wrangler d1 execute vzdashboard-db --remote --file=./cloudflare/schema.sql

PRAGMA foreign_keys = ON;

-- 1. Extended User Profile, Avatar (R2) & UI Preferences keyed by permanent hard UUID (owner_sub = vzu_...)
CREATE TABLE IF NOT EXISTS dashboard_profiles (
  owner_sub TEXT PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE,
  vz_mail TEXT NOT NULL COLLATE NOCASE,
  primary_email TEXT NOT NULL COLLATE NOCASE,
  display_name TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  middle_name TEXT DEFAULT NULL,
  last_name TEXT DEFAULT NULL,
  birth_place TEXT DEFAULT NULL,
  birth_date TEXT DEFAULT NULL,
  gender TEXT NOT NULL DEFAULT 'prefer_not_to_say'
    CHECK (gender IN ('female', 'male', 'prefer_not_to_say', 'custom')),
  custom_gender TEXT DEFAULT NULL,
  account_type TEXT NOT NULL DEFAULT 'personal'
    CHECK (account_type IN ('personal', 'organization', 'business')),
  avatar_r2_key TEXT DEFAULT NULL,
  avatar_content_type TEXT DEFAULT NULL,
  avatar_updated_at TEXT DEFAULT NULL,
  one_time_username_eligible INTEGER NOT NULL DEFAULT 0,
  one_time_username_claimed_at TEXT DEFAULT NULL,
  preferred_locale TEXT NOT NULL DEFAULT 'id' CHECK (preferred_locale IN ('id', 'en')),
  preferred_theme TEXT NOT NULL DEFAULT 'system' CHECK (preferred_theme IN ('light', 'dark', 'system')),
  deactivation_requested_at TEXT DEFAULT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. WHMCS / Domain Registrar Extended Billing & Contact Profile (per user)
CREATE TABLE IF NOT EXISTS user_billing_profiles (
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
  preferred_currency TEXT NOT NULL DEFAULT 'IDR' CHECK (preferred_currency IN ('IDR', 'USD')),
  whois_privacy_default INTEGER NOT NULL DEFAULT 1,
  auto_renew_default INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Public Profile Settings & Privacy Controls (consumed by profile.vz.gay Next.js Worker via Service Binding)
CREATE TABLE IF NOT EXISTS public_profile_settings (
  owner_sub TEXT PRIMARY KEY,
  public_slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  visibility TEXT NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'unlisted', 'private')),
  allow_search_indexing INTEGER NOT NULL DEFAULT 1,
  allow_verified_public_directory INTEGER NOT NULL DEFAULT 0,
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  show_avatar INTEGER NOT NULL DEFAULT 1,
  show_bio INTEGER NOT NULL DEFAULT 1,
  show_social_links INTEGER NOT NULL DEFAULT 1,
  show_ecosystem_badges INTEGER NOT NULL DEFAULT 1,
  show_vz_mail INTEGER NOT NULL DEFAULT 0,
  show_birthday_mode TEXT NOT NULL DEFAULT 'hidden'
    CHECK (show_birthday_mode IN ('hidden', 'day_month', 'full')),
  social_links_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_public_profile_slug ON public_profile_settings (public_slug);

-- 4. Public Slug Tombstones (anti-reuse protection matching vzrtc cast_links & vzmenfess)
--    Prevents retired public profile slugs or claimed legacy usernames from being hijacked by another user.
CREATE TABLE IF NOT EXISTS profile_slug_tombstones (
  slug TEXT PRIMARY KEY COLLATE NOCASE,
  owner_sub TEXT NOT NULL,
  replaced_by_slug TEXT DEFAULT NULL,
  reason TEXT NOT NULL DEFAULT 'renamed'
    CHECK (reason IN ('renamed', 'username_claimed', 'deleted')),
  retired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_slug_tombstones_owner ON profile_slug_tombstones (owner_sub, retired_at DESC);

-- 5. Active Device Sessions (viewable and revocable from myaccount.vz.gay)
CREATE TABLE IF NOT EXISTS user_device_sessions (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  device_name TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'desktop'
    CHECK (device_type IN ('desktop', 'mobile', 'tablet')),
  browser_os TEXT NOT NULL,
  location_label TEXT NOT NULL DEFAULT 'Indonesia',
  ip_masked TEXT NOT NULL DEFAULT '',
  is_current INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  last_active_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_device_sessions_owner ON user_device_sessions (owner_sub, revoked, last_active_at DESC);

-- 6. Connected Ecosystem & Third-Party App Permissions (managed & revocable by user)
CREATE TABLE IF NOT EXISTS user_connected_apps (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  client_id TEXT NOT NULL,
  app_name TEXT NOT NULL,
  app_domain TEXT NOT NULL,
  app_category TEXT NOT NULL DEFAULT 'ecosystem' CHECK (app_category IN ('ecosystem', 'third_party')),
  scopes_json TEXT NOT NULL DEFAULT '["openid","profile","email"]',
  granted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT DEFAULT NULL,
  UNIQUE (owner_sub, client_id)
);

CREATE INDEX IF NOT EXISTS idx_connected_apps_owner ON user_connected_apps (owner_sub, revoked_at);

-- 7. Dashboard Security & Activity Log (pruned after 90 days via Cron Trigger)
CREATE TABLE IF NOT EXISTS dashboard_activity_logs (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  action_type TEXT NOT NULL,
  summary_id TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT '',
  location_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_owner_created ON dashboard_activity_logs (owner_sub, created_at DESC);
