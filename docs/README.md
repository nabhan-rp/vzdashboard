# VZ Account & Ecosystem Portal (`myaccount.vz.gay`)

Portal akun dan ekosistem terpadu untuk **VZ** (`vzdashboard`), dirancang dengan tema visual seragam bersama `accounts.vz.gay` (`vzaccounts`) dan tata letak bersih ala Google Account + Microsoft Account yang menampilkan seluruh **26 layanan ekosistem VZ** dalam satu dasbor — lengkap dengan **Light & Dark Mode** serta bahasa **Indonesia / English**.

## Arsitektur Pemisahan Tugas & Read-Only Cross-Service

- **`accounts.vz.gay` (`vzaccounts`)** tetap menjadi *Single Source of Truth* untuk autentikasi, penerbitan token OIDC/OAuth 2.0 (PKCE), social login, 2FA, dan Passkey.
- **`myaccount.vz.gay` (`vzdashboard`)** bertindak sebagai **Klien OIDC (Authorization Code + PKCE S256)** yang mengelola:
  - **Hub 26 Layanan Ekosistem VZ** secara *strictly read-only* dan terikat hanya pada akun pengguna yang sedang login — melalui **Cloudflare Workers Service Bindings** (`GET /internal/v1/user-summary`) dengan fallback query D1 read-only yang dilindungi guard `assertReadOnlyUserSelectSql` serta resolusi identitas ganda (`vzSub`, `legacyAuth0Sub`, email utama, `@vz.gay`),
  - Foto profil di **Cloudflare R2** (`vzaccounts-avatars`),
  - Biodata lengkap & **Profil Penagihan VZ Pay (`pay.vz.gay`)** di **Cloudflare D1** (`vzdashboard-db`),
  - Pengaturan privasi & slug profil publik (`profile.vz.gay/$slug`) lengkap dengan tabel *tombstone* anti-reuse,
  - Kontrol keamanan (mode tanpa sandi, 5 metode 2FA, penautan/pemutusan 13 penyedia sosial) melalui **Service Binding** `VZACCOUNTS`,
  - Manajemen perangkat aktif, aplikasi terhubung, ekspor data akun (JSON), penonaktifan akun (masa tenggang 30 hari), dan katalog publik `GET /api/v1/platform/catalog` untuk `platform.vz.gay` & `dev.vz.gay`.

## Pengembangan Lokal

```bash
npm install
npm test
npm run dev
```

Buka `http://localhost:3000`. Mode pratinjau lokal menyajikan sesi pengguna yang sudah masuk secara bawaan agar seluruh 8 bagian dasbor (termasuk Hub 26 Layanan VZ & profil penagihan VZ Pay) dapat diuji langsung. Klik **Keluar** pada menu avatar untuk mencoba layar gerbang masuk (`SignInGate`).

## Dokumentasi Deploy Cloudflare & Migrasi Repo 1-per-1

- [docs/dashboard-setup.md](./dashboard-setup.md) — Panduan provisioning D1, KV, R2, Service Bindings, dan `wrangler secret put` untuk `vzdashboard`.
- [docs/migration-prompts/00-CLOUDFLARE-SETUP-DAN-ARSITEKTUR.md](./migration-prompts/00-CLOUDFLARE-SETUP-DAN-ARSITEKTUR.md) — Peta lengkap arsitektur Cloudflare read-only + **22 file prompt migrasi 1-per-1 siap copy-paste** untuk seluruh repo VZ (`vz.gay`, `vzmail`, `vzdesk`, `vzrtc`, `vzfiles`, `vzconvert`, `vzbuilder`, `vzlibrary`, `vzjournal`, `vzfithealth`, `vzculture`, `vztour`, `vzgreen`, `vzgames`, `vzapp`, `vzmenfess`, `vzforum`, `vzads`, `vzcodeplace`, `vzai`, `search-engine`, `vzsupport`, `microfeed`, `wonderplace`, serta `profile.vz.gay`, `pay.vz.gay`, dan `platform.vz.gay`/`dev.vz.gay`).
