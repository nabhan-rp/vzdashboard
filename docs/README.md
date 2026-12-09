# VZ Account Dashboard (`myaccount.vz.gay`)

Portal manajemen akun pengguna untuk ekosistem **VZ** (`vzdashboard`), dirancang dengan tema visual seragam bersama `accounts.vz.gay` (`vzaccounts`) dan tata letak ala Google Account (`myaccount.google.com`) dengan dukungan penuh **Light & Dark Mode** serta bahasa **Indonesia / English**.

## Arsitektur Pemisahan Tugas

- **`accounts.vz.gay` (`vzaccounts`)** tetap menjadi *Single Source of Truth* untuk autentikasi, penerbitan token OIDC, social login, dan kredensial utama.
- **`myaccount.vz.gay` (`vzdashboard`)** bertindak sebagai **Klien OIDC (Authorization Code + PKCE S256)** yang mengelola:
  - Foto profil di **Cloudflare R2** (`vzaccounts-avatars`),
  - Biodata lengkap & profil penagihan/registrar domain (WHMCS-ready) di **Cloudflare D1** (`vzdashboard-db`),
  - Pengaturan privasi & slug profil publik (`profile.vz.gay/$slug`) lengkap dengan tabel *tombstone* anti-reuse,
  - Kontrol keamanan (mode tanpa sandi, 5 metode 2FA, penautan/pemutusan 13 penyedia sosial) melalui **Service Binding** `VZACCOUNTS`,
  - Manajemen perangkat aktif, aplikasi terhubung, ekspor data akun (JSON), dan penonaktifan akun (masa tenggang 30 hari).

## Pengembangan Lokal

```bash
npm install
npm test
npm run dev
```

Buka `http://localhost:3000`. Mode pratinjau lokal menyajikan sesi pengguna yang sudah masuk secara bawaan agar seluruh 7 bagian dasbor dapat diuji langsung. Klik **Keluar** pada menu avatar untuk mencoba layar gerbang masuk (`SignInGate`).

## Dokumentasi Deploy Cloudflare

Lihat [docs/dashboard-setup.md](./dashboard-setup.md) untuk panduan lengkap provisioning D1, KV, R2, Service Bindings, dan `wrangler secret put`.
