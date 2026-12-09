# Panduan Setup & Deploy Cloudflare — `myaccount.vz.gay` (`vzdashboard`)

Dokumen internal ini menjelaskan langkah konfigurasi resource Cloudflare untuk Worker `vzdashboard` agar terhubung mulus dengan `vzaccounts` (`accounts.vz.gay`), `vzmail` (`mail.vz.gay`), seluruh layanan ekosistem VZ di Cloudflare Workers, serta fondasi *plug-and-play* bagi `profile.vz.gay`, `pay.vz.gay`, `platform.vz.gay`, dan `dev.vz.gay`.

## 1. Buat Resource Cloudflare

```bash
# 1. Buat database D1 khusus dashboard
wrangler d1 create vzdashboard-db

# 2. Buat KV namespace untuk sesi dashboard & state PKCE
wrangler kv namespace create DASHBOARD_KV

# 3. Buat bucket R2 bersama untuk foto profil (dipakai juga oleh profile.vz.gay & accounts.vz.gay)
wrangler r2 bucket create vzaccounts-avatars
```

Salin `database_id` dan `id` KV yang dihasilkan lalu perbarui file `/wrangler.toml`.

## 2. Jalankan Migrasi Skema D1

```bash
wrangler d1 execute vzdashboard-db --remote --file=./cloudflare/schema.sql
```

Tabel yang dibuat di `vzdashboard-db` (seluruh tabel konsisten memakai `owner_sub`):
- `dashboard_profiles` — Biodata lengkap, `legacy_auth0_sub` (untuk resolusi data Auth0 lama), referensi key R2 avatar, preferensi bahasa/tema, status klaim username 1×, status penonaktifan.
- `user_billing_profiles` — Profil penagihan & pembayaran **VZ Pay (`pay.vz.gay`)**: alamat penagihan, nomor telepon, `paperless_receipt_default`, dan `auto_renew_default`.
- `public_profile_settings` — Pengaturan halaman publik `profile.vz.gay/$slug` (slug aktif, visibilitas, indeks mesin pencari, bio, sakelar visibilitas per-bidang).
- `profile_slug_tombstones` — Catatan slug & username lama yang dikunci permanen agar tidak dapat didaftarkan ulang oleh orang lain.
- `user_device_sessions` — Daftar perangkat & sesi aktif (termasuk `revoked` & `revoked_at`).
- `user_connected_apps` — Daftar aplikasi ekosistem & pihak ketiga yang terhubung.
- `dashboard_activity_logs` — Riwayat aktivitas keamanan & perubahan profil.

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
  - `VZACCOUNTS` → Worker `vzaccounts` (`accounts.vz.gay`)
  - `VZMAIL` → Worker `vzmail` (`mail.vz.gay`, `links.vz.gay`, `imy.li`)
- **Siap aktifkan (uncomment setelah migrasi tiap repo):**
  - 23 Service Binding untuk layanan VZ lainnya di Cloudflare Workers (`vz-gay`, `vzdesk`, `vzfiles`, `vzconvert`, `vzrtc`, `vzbuilder`, `vz-codeplace`, `vzads`, `vz-ai`, `search-engine`, `vzlibrary`, `vzjournal`, `vzculture`, `vzgreen`, `vzfithealth`, `vztour`, `vzgames`, `vz-app-play-hub`, `vzmenfess`, `vzforum`, `microfeed`, `vzsupport`, serta `vzprofile` & `vzpay`).
  - `wonderplace` berjalan di hosting eksternal non-Cloudflare sehingga tidak memakai Service Binding.
- **Fallback Read-Only D1 Opsional (`SVC_*_DB`):**
  - `cloudflare/ecosystemAggregator.ts` hanya menjalankan satu statement `SELECT` berparameter `WHERE` yang sudah divalidasi oleh `assertReadOnlyUserSelectSql` (terikat strictly ke user yang sedang login — nol mutasi).

## 5. Endpoint Internal & Publik Plug-and-Play

- `GET /internal/v1/profile/public?slug=<slug>` (header `X-VZ-Internal-Secret`) → untuk `profile.vz.gay` (Next.js SSR).
- `GET /api/dashboard/services/overview` (sesi user aktif) → mengagregasi ringkasan read-only 26 layanan VZ milik user.
- `GET /api/v1/platform/catalog` (publik, ber-cache) → katalog layanan & daftar scope OAuth/OIDC untuk `platform.vz.gay` dan `dev.vz.gay`.

## 6. Prompt Migrasi 1-per-1 untuk Seluruh Repo VZ

Lihat folder [`/docs/migration-prompts/`](./migration-prompts/00-CLOUDFLARE-SETUP-DAN-ARSITEKTUR.md) untuk panduan arsitektur lengkap dan prompt siap salin per repositori.

## 7. Build & Deploy

```bash
npm run build
wrangler deploy
```
