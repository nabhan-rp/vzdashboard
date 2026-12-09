# Panduan Setup & Deploy Cloudflare — `myaccount.vz.gay` (`vzdashboard`)

Dokumen internal ini menjelaskan langkah konfigurasi resource Cloudflare untuk Worker `vzdashboard` agar terhubung mulus dengan `vzaccounts` (`accounts.vz.gay`), `vzmail` (`mail.vz.gay`), seluruh layanan ekosistem VZ di Cloudflare Workers, serta fondasi *plug-and-play* bagi `profile.vz.gay`, `pay.vz.gay`, `platform.vz.gay`, dan `dev.vz.gay`.

## 1. Buat Resource Cloudflare

```bash
# 1. Buat database D1 khusus dashboard
wrangler d1 create vzdashboard-db

# 1b. Buat database D1 khusus profil alamat penagihan VZ Pay (diatur dari dashboard, dibaca read-only oleh pay.vz.gay)
wrangler d1 create vzpay-billing-db

# 2. Buat KV namespace untuk sesi dashboard & state PKCE
wrangler kv namespace create DASHBOARD_KV

# 3. Buat bucket R2 bersama untuk foto profil (dipakai juga oleh profile.vz.gay & accounts.vz.gay)
wrangler r2 bucket create vzaccounts-avatars
```

Salin kedua `database_id` (`DASHBOARD_DB` dan `BILLING_DB`) serta `id` KV yang dihasilkan lalu perbarui file `/wrangler.toml`.

## 2. Jalankan Migrasi Skema D1

```bash
# Migrasi database profil & privasi dashboard (database baru)
wrangler d1 execute vzdashboard-db --remote --file=./cloudflare/schema.sql

# Upgrade database vzdashboard-db yang sudah ada sebelumnya (menambah status opt-in VZ Mail)
wrangler d1 execute vzdashboard-db --remote --command="ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated INTEGER NOT NULL DEFAULT 0; ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated_at TEXT DEFAULT NULL;"

# Migrasi database profil alamat penagihan VZ Pay (`BILLING_DB`)
wrangler d1 execute vzpay-billing-db --remote --file=./cloudflare/schema-billing.sql
```

Tabel di `vzdashboard-db` (`DASHBOARD_DB`, konsisten memakai `owner_sub`):
- `dashboard_profiles` — Biodata lengkap, `legacy_auth0_sub` (untuk resolusi data Auth0 lama), referensi key R2 avatar, preferensi bahasa/tema, status opt-in VZ Mail (`vz_mail_activated`, `vz_mail_activated_at`), status klaim username 1×, dan status penonaktifan.
- `public_profile_settings` — Pengaturan halaman publik `profile.vz.gay/$slug` (slug aktif, visibilitas, indeks mesin pencari, bio, sakelar visibilitas per-bidang).
- `profile_slug_tombstones` — Catatan slug & username lama yang dikunci permanen (sinkron dengan `retired_usernames` di `vzaccounts`) agar tidak dapat didaftarkan ulang oleh orang lain.
- `user_device_sessions` — Daftar perangkat & sesi aktif (termasuk `revoked` & `revoked_at`).
- `user_connected_apps` — Daftar aplikasi ekosistem & pihak ketiga yang terhubung.
- `dashboard_activity_logs` — Riwayat aktivitas keamanan & perubahan profil.

Tabel di `vzpay-billing-db` (`BILLING_DB`, terpisah dari `vzdashboard-db` maupun `vzpay-db`):
- `user_billing_profiles` — Profil alamat penagihan & preferensi pembayaran **VZ Pay (`pay.vz.gay`)**: alamat penagihan, nomor telepon, NPWP, mata uang, `paperless_receipt_default`, dan `auto_renew_default`. **Single Writer** tetap di `myaccount.vz.gay` (pengguna mengaturnya dari dasbor), sedangkan Worker `pay.vz.gay` hanya membacanya secara *read-only* saat mengeksekusi transaksi (dan mencatat transaksi inbound/outbound, merchant, kategori layanan berbayar, serta API `tripay.co.id` di D1 finansial terpisah `vzpay-db`).

## 3. Atur Secrets Worker

```bash
wrangler secret put SESSION_SECRET
wrangler secret put INTERNAL_RPC_SECRET
```

Catatan penting:
- `INTERNAL_RPC_SECRET` harus **identik** dengan secret yang dipasang pada Worker `vzaccounts` dan setiap Worker layanan VZ agar panggilan RPC internal melalui Service Binding (`X-VZ-Internal-Secret`) terverifikasi secara constant-time.
- Pastikan client OIDC `vzmyaccount` dengan `redirect_uri` `https://myaccount.vz.gay/auth/callback` telah diizinkan di Worker `vzaccounts`.

## 4. Service Bindings & Kebijakan Strictly Read-Only (`wrangler.toml`)

- **Aktif bawaan:**
  - `VZACCOUNTS` → Worker `vzaccounts` (`accounts.vz.gay`) — dipakai untuk hidrasi status keamanan/metode login (`POST /internal/v1/security/overview`), sinkronisasi klaim username 1× & tombstone (`POST /internal/v1/username/claim`), serta aktivasi opt-in kotak masuk VZ Mail (`POST /internal/v1/mail/activate`).
- **Opsional — uncomment setelah repo masing-masing dimigrasi & dideploy:**
  - `VZMAIL` → Worker `vzmail` (`mail.vz.gay`, `links.vz.gay`, `imy.li`). Sengaja di-comment di `wrangler.toml` (sama seperti di `vzaccounts`) agar deploy tidak gagal sebelum `vzmail` selesai dimigrasi.
  - Service Binding untuk layanan VZ lainnya di Cloudflare Workers (`vzdesk`, `vzfiles`, `vzconvert`, `vzrtc`, `vzbuilder`, `vzcodeplace`, `vzads`, `vzlibrary`, `vzjournal`, `vzculture`, `vzgreen`, `vzfithealth`, `vztour`, `vzgames`, `vzapp`, `vzmenfess`, `vzforum`, `vzsupport`, `nurdb`, serta `vzprofile`, `vzpay`, & `vzplatform`).
  - **Penting — Cloudflare Pages (`*.pages.dev`) vs. Cloudflare Workers:** Di Cloudflare, `[[services]]` Service Binding dari Worker `vzdashboard` **hanya dapat mengarah ke Cloudflare Worker** (dengan `service = "<nama persis di Cloudflare Dashboard>"`), bukan ke proyek Cloudflare Pages (`*.pages.dev`). Untuk aplikasi yang saat ini di-deploy sebagai Cloudflare Pages (`vzfiles.pages.dev`, `vzads.pages.dev`, `vzapp.pages.dev`), `vzdashboard` dapat langsung membaca ringkasan lewat **Direct Read-Only D1 Binding (`SVC_*_DB`)** tanpa mengubahnya menjadi Worker — atau jika dipindahkan ke Cloudflare Worker, gunakan nama persis di Dashboard (`vzfiles`, `vzads`, `vzapp`).
  - `ai.vz.gay` (`vzai-landingpage`), `vz.gay` (`vz-gay.pages.dev`), dan `search.vz.gay` (`searchgay.pages.dev`) berjalan di **Cloudflare Pages**, sedangkan `wonderplace` berjalan di hosting eksternal non-Cloudflare.
- **Fallback Read-Only D1 Opsional (`SVC_*_DB`):**
  - `cloudflare/ecosystemAggregator.ts` hanya menjalankan satu statement `SELECT` berparameter `WHERE` yang sudah divalidasi oleh `assertReadOnlyUserSelectSql` (terikat strictly ke user yang sedang login — nol mutasi).

## 5. Endpoint Internal & Publik Plug-and-Play

- `POST /internal/v1/profile/public` (header `X-VZ-Internal-Secret`) → untuk `profile.vz.gay` (Next.js SSR).
- `GET /internal/v1/billing/profile?ownerSub=<sub...>` (header `X-VZ-Internal-Secret`) → untuk `pay.vz.gay` membaca profil penagihan dari `vzpay-billing-db` secara *read-only* (atau bind langsung `vzpay-billing-db` secara *read-only*).
- `POST /api/dashboard/username/claim` & `POST /api/dashboard/vzmail/activate` (sesi user aktif) → mendelegasikan mutasi identitas ke `vzaccounts` (`POST /internal/v1/username/claim` & `POST /internal/v1/mail/activate`) sebagai Single Source of Truth lalu menyinkronkan mirror `dashboard_profiles` dan `profile_slug_tombstones`.
- `GET /api/dashboard/services/overview` (sesi user aktif) → mengagregasi ringkasan read-only seluruh 64 layanan VZ (37 aktif) milik user.
- `GET /api/v1/platform/catalog` (publik, ber-cache) → katalog lengkap 64 layanan & daftar scope OAuth/OIDC untuk `platform.vz.gay` dan `dev.vz.gay`.

## 6. Prompt Migrasi 1-per-1 untuk Seluruh Repo VZ

Lihat folder [`/docs/migration-prompts/`](./migration-prompts/00-CLOUDFLARE-SETUP-DAN-ARSITEKTUR.md) untuk panduan arsitektur lengkap dan prompt siap salin per repositori.

## 7. Build & Deploy

```bash
npm run build
wrangler deploy
```
