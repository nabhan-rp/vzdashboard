-- VZ Pay User Billing Profiles — Dedicated Cloudflare D1 Schema (`vzpay-billing-db`)
--
-- Architecture & Ownership:
-- - Single Writer: `vzdashboard` (`myaccount.vz.gay`) via `BILLING_DB` binding
--   Users create & update their billing address, phone, tax ID, currency, and
--   receipt/auto-renew preferences exclusively from `myaccount.vz.gay`.
-- - Read-Only Consumer: `vzpay` (`pay.vz.gay`) payment gateway executor
--   Reads user billing profiles strictly read-only (either by binding `vzpay-billing-db`
--   read-only or calling `GET /internal/v1/billing/profile?ownerSub=<sub...>` via Service Binding).
-- - Financial Ledger Isolation: `pay.vz.gay` keeps its own separate D1 (`vzpay-db`)
--   for inbound/outbound transactions, merchants, paid service categories, invoices,
--   and Tripay (`tripay.co.id`) payment gateway records & webhooks.
--
-- Provision & Migrate:
--   npx wrangler d1 create vzpay-billing-db
--   npx wrangler d1 execute vzpay-billing-db --remote --file=cloudflare/schema-billing.sql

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
  preferred_currency TEXT NOT NULL DEFAULT 'IDR',
  paperless_receipt_default INTEGER NOT NULL DEFAULT 1,
  auto_renew_default INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_billing_profiles_updated_at
  ON user_billing_profiles (updated_at DESC);
