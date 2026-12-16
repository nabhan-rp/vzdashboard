-- VZ Account Dashboard (myaccount.vz.gay) — Dedicated D1 Schema (`vzdashboard-db`)
-- Strictly separated from `vzaccounts-db` (owned exclusively by `accounts.vz.gay`).
-- Stores extended user profile, R2 avatar metadata, VZ Pay (`pay.vz.gay`) billing profile,
-- public profile (`profile.vz.gay`) settings + tombstone anti-reuse log,
-- active device sessions, connected apps, and audit activity.

CREATE TABLE IF NOT EXISTS dashboard_profiles (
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
);

-- Existing D1 upgrade helper (run once if dashboard_profiles already exists):
-- ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated INTEGER NOT NULL DEFAULT 0;
-- ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated_at TEXT DEFAULT NULL;
-- ALTER TABLE dashboard_profiles ADD COLUMN email_pref_promo INTEGER NOT NULL DEFAULT 0;
-- ALTER TABLE dashboard_profiles ADD COLUMN email_pref_news INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_dashboard_profiles_legacy_sub
  ON dashboard_profiles (legacy_auth0_sub);

-- NOTE: `user_billing_profiles` has been separated into its own dedicated Cloudflare D1
-- database (`vzpay-billing-db`, binding `BILLING_DB`) defined in `cloudflare/schema-billing.sql`.
-- `myaccount.vz.gay` is the single writer for user billing profiles, while `pay.vz.gay`
-- consumes it strictly read-only alongside its own payment-gateway ledger D1 (`vzpay-db`).

-- Public Profile Settings consumed by `profile.vz.gay` (Next.js SSR Worker) via Service Binding
CREATE TABLE IF NOT EXISTS public_profile_settings (
  owner_sub TEXT PRIMARY KEY,
  public_slug TEXT NOT NULL UNIQUE,
  visibility TEXT NOT NULL DEFAULT 'public', -- 'public' | 'unlisted' | 'private'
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
  show_birthday_mode TEXT NOT NULL DEFAULT 'hidden', -- 'hidden' | 'day_month' | 'full'
  social_links_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_public_profile_slug
  ON public_profile_settings (public_slug);

-- Tombstone table blocking permanent re-registration of retired public slugs / handles
CREATE TABLE IF NOT EXISTS profile_slug_tombstones (
  slug TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  replaced_by_slug TEXT DEFAULT NULL,
  reason TEXT NOT NULL DEFAULT 'renamed', -- 'renamed' | 'username_claimed' | 'deleted'
  retired_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_slug_tombstones_owner
  ON profile_slug_tombstones (owner_sub, retired_at DESC);

-- Active signed-in devices & sessions for this user
CREATE TABLE IF NOT EXISTS user_device_sessions (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  device_name TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'desktop', -- 'desktop' | 'mobile' | 'tablet'
  browser_os TEXT NOT NULL,
  location_label TEXT NOT NULL DEFAULT '',
  ip_masked TEXT NOT NULL DEFAULT '',
  is_current INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  last_active_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_device_sessions_user
  ON user_device_sessions (owner_sub, revoked, last_active_at DESC);

-- Connected VZ Ecosystem & Third-Party Applications
CREATE TABLE IF NOT EXISTS user_connected_apps (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  client_id TEXT NOT NULL,
  app_name TEXT NOT NULL,
  app_domain TEXT NOT NULL,
  app_category TEXT NOT NULL DEFAULT 'ecosystem', -- 'ecosystem' | 'third_party'
  scopes_json TEXT NOT NULL DEFAULT '[]',
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT DEFAULT NULL,
  UNIQUE (owner_sub, client_id)
);

CREATE INDEX IF NOT EXISTS idx_connected_apps_user
  ON user_connected_apps (owner_sub, app_category);

-- Recent Security & Account Activity Log (pruned to 90 days by daily cron)
CREATE TABLE IF NOT EXISTS dashboard_activity_logs (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  action_type TEXT NOT NULL,
  summary_id TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT '',
  location_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user
  ON dashboard_activity_logs (owner_sub, created_at DESC);
