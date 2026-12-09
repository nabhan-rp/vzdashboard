# Panduan Setup & Deploy Cloudflare — `myaccount.vz.gay` (`vzdashboard`)

Dokumen internal ini menjelaskan langkah konfigurasi resource Cloudflare untuk Worker `vzdashboard` agar terhubung mulus dengan `vzaccounts` (`accounts.vz.gay`), `vzmail` (`mail.vz.gay`), dan `vzprofile` (`profile.vz.gay`).

## 1. Buat Resource Cloudflare

```bash
# 1. Buat database D1 khusus dashboard
wrangler d1 create vzdashboard-db

# 2. Buat KV namespace untuk sesi dashboard & state PKCE
wrangler kv namespace create DASHBOARD_KV

# 3. Buat bucket R2 bersama untuk foto profil (dipakai juga oleh profile.vz.gay & accounts.vz.gay)
wrangler r2 bucket create vzaccounts-avatars
```

Salin `database_id` dan `id` KV yang dihasilkan lalu perbarui file `wrangler.toml`.

## 2. Jalankan Migrasi Skema D1

```bash
wrangler d1 execute vzdashboard-db --remote --file=./cloudflare/schema.sql
```

Tabel yang dibuat di `vzdashboard-db`:
- `dashboard_profiles` — Biodata lengkap, referensi key R2 avatar, preferensi bahasa/tema, status klaim username 1×, status penonaktifan.
- `user_billing_profiles` — Data kontak & alamat penagihan/registrar domain (WHMCS-ready).
- `public_profile_settings` — Pengaturan halaman publik `profile.vz.gay/$slug` (slug aktif, visibilitas, indeks mesin pencari, bio, sakelar visibilitas per-bidang).
- `profile_slug_tombstones` — Catatan slug & username lama yang dikunci permanen agar tidak dapat didaftarkan ulang oleh orang lain.
- `user_device_sessions` — Daftar perangkat & sesi aktif.
- `user_connected_apps` — Daftar aplikasi ekosistem & pihak ketiga yang terhubung.
- `dashboard_activity_logs` — Riwayat aktivitas keamanan & perubahan profil.

## 3. Atur Secrets Worker

```bash
wrangler secret put SESSION_SECRET
wrangler secret put INTERNAL_RPC_SECRET
```

Catatan penting:
- `INTERNAL_RPC_SECRET` harus **identik** dengan secret yang dipasang pada Worker `vzaccounts` agar panggilan RPC internal melalui Service Binding `VZACCOUNTS` (`POST /internal/v1/security/overview`, `POST /internal/v1/security/password-toggle`, dsb.) terverifikasi.
- Pastikan client OIDC `vzmyaccount` dengan `redirect_uri` `https://myaccount.vz.gay/auth/callback` telah diizinkan di Worker `vzaccounts`.

## 4. Service Bindings (`wrangler.toml`)

- `VZACCOUNTS` → Worker `vzaccounts` (`accounts.vz.gay`)
- `VZMAIL` → Worker `vzmail` (`mail.vz.gay`)
- `VZPROFILE` → Worker `vzprofile` (`profile.vz.gay`, aktifkan saat Worker Next.js `vzprofile` sudah dideploy)

Worker `vzdashboard` juga menyediakan endpoint RPC internal `GET /internal/v1/profile/public?slug=<slug>` (diautentikasi dengan header `X-VZ-Internal-Secret`) agar Worker `vzprofile` dapat membaca data profil publik yang sudah difilter sesuai pengaturan privasi pengguna.

## 5. Build & Deploy

```bash
npm run build
wrangler deploy
```
