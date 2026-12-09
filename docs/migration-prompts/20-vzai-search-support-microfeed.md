# Prompt Migrasi — `vzai-landingpage`, `search-engine`, `vzsupport`, & `microfeed`

File ini memuat **4 blok prompt terpisah** (1 blok = 1 repo) agar mudah disalin satu per satu ke Google AI Studio, Antigravity IDE, atau GitHub Copilot.

---

## A. `vzai-landingpage` (`ai.vz.gay`) — Cloudflare Pages (Landing Page Publik, Bukan CF Workers)

> **Catatan Arsitektur (Terverifikasi dari `github.com/nabhan-rp/vzai-landingpage`):**
> - Repo ini dideploy ke **Cloudflare Pages** (`wrangler.toml` memakai `pages_build_output_dir = "dist"` dengan `functions/_middleware.js` dan `public/_redirects`), **bukan** Cloudflare Workers.
> - Aplikasi berupa *landing page* publik statis (React 19 + Vite: pratinjau chat statis, roadmap, formulir waitlist di `localStorage`, serta `Footer` yang sudah menautkan `https://myaccount.vz.gay` & `https://vz.gay`) **tanpa database D1/KV dan tanpa login akun**.
> - Karena bukan Cloudflare Worker dan bersifat **Akses Publik**, `vzdashboard` **tidak** memakai Service Binding `VZAI` maupun endpoint `/internal/v1/user-summary` untuk repo ini.
> - Integrasi OIDC PKCE (`accounts.vz.gay`) nantinya cukup dipasang pada repo aplikasi chat interaktif `chat.ai.vz.gay` ketika aplikasi chat tersebut dibangun/dideploy terpisah.

```text
Rapikan proyek vzai-landingpage (Cloudflare Pages: pages_build_output_dir = "dist", functions/_middleware.js, domain: ai.vz.gay, React 19 + Vite) agar 100% sinkron dengan ekosistem Akun VZ tanpa mengubah arsitektur Cloudflare Pages-nya.

TUGAS WAJIB:
1. Hapus sisa variabel placeholder Auth0 lama (VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID, VITE_AUTH0_REDIRECT_URI) di file .env.example dan ganti dengan referensi ekosistem VZ:
   - VITE_VZ_ACCOUNTS_URL="https://accounts.vz.gay"
   - VITE_ACCOUNT_PORTAL_URL="https://myaccount.vz.gay"
2. Pertahankan konfigurasi Cloudflare Pages apa adanya (pages_build_output_dir = "dist", public/_redirects, public/_headers, serta functions/_middleware.js dengan guard header X-Proxy-Origin: vz-wildcard-proxy). JANGAN mengubahnya menjadi Cloudflare Worker dan JANGAN membuat endpoint /internal/v1/user-summary karena ini halaman publik statis tanpa database user.
3. Pastikan seluruh tautan akun di Footer / TopBar / StatusModal mengarah ke https://myaccount.vz.gay dan https://vz.gay tanpa menampilkan istilah teknis server/Auth0/Cloudflare di UI publik.
```

---

## B. `search-engine` (`search.vz.gay`) — Worker `search-engine`

```text
Integrasikan proyek search-engine (Worker: search-engine, domain: search.vz.gay) dengan Akun VZ (accounts.vz.gay) secara opsional (pencarian tetap bisa dipakai publik tanpa login, namun user yang masuk bisa menyimpan preferensi) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Tambahkan dukungan OIDC PKCE (S256) opsional ke https://accounts.vz.gay untuk menyimpan preferensi pencarian (bahasa, safe-search, tampilan).
2. Tambah endpoint read-only GET /internal/v1/user-summary (verifikasi constant-time header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET):
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan bacaan strictly read-only untuk preferensi/bookmark pencarian user jika tersedia (nol mutasi).
   - Kembalikan JSON dengan serviceId: "vzsearch", status: "active", headline, itemCount, lastActivityAt, dan highlights.
3. Tautkan ikon profil / menu aplikasi di pojok kanan atas search.vz.gay ke https://myaccount.vz.gay tanpa istilah teknis di UI publik.
```

---

## C. `vzsupport` (`support.vz.gay`) — Worker `vzsupport`

```text
Migrasi proyek vzsupport (Worker: vzsupport, domain: support.vz.gay) ke Akun VZ (accounts.vz.gay) dan sediakan ringkasan tiket bantuan read-only untuk myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti autentikasi lama dengan OIDC PKCE (S256) menuju https://accounts.vz.gay dan gunakan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar tiket bantuan lama user tetap terlihat.
2. Tambah endpoint read-only GET /internal/v1/user-summary (verifikasi constant-time header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET):
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query strictly read-only (SELECT berparameter WHERE milik user; nol mutasi) untuk menghitung jumlah tiket aktif & tiket selesai milik user.
   - Kembalikan JSON:
     {
       "serviceId": "vzsupport",
       "status": "active",
       "headline": "<contoh: 1 tiket bantuan terbuka>",
       "itemCount": <jumlah tiket>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Tiket terbuka", "value": "<angka>" },
         { "label": "Tiket selesai", "value": "<angka>" }
       ]
     }
3. Arahkan tombol "Kembali ke Akun VZ" di support.vz.gay ke https://myaccount.vz.gay tanpa jargon teknis di UI publik.
```

---

## D. `microfeed` (`blog.vz.gay`) — Worker `microfeed` (Akses Publik)

> **Catatan Klasifikasi di `myaccount.vz.gay`:** `blog.vz.gay` dan `search.vz.gay` ditampilkan dengan label **Akses Publik** (tidak memerlukan data akun konsumen). Integrasi di bawah khusus untuk login penulis/admin blog.

```text
Integrasikan proyek microfeed (Worker: microfeed, Astro + React + D1 FEED_DB + R2 MEDIA_BUCKET, domain: blog.vz.gay) dengan Akun VZ (accounts.vz.gay) untuk autentikasi admin/penulis.

TUGAS WAJIB:
1. Hubungkan autentikasi admin/penulis microfeed ke OIDC PKCE (S256) https://accounts.vz.gay (menggantikan login lama) dengan validasi JWKS atau Service Binding VZACCOUNTS.
2. Pastikan pembaca publik tetap dapat membaca seluruh artikel & RSS feed tanpa login.
3. Pastikan footer/navbar blog.vz.gay menautkan portal ekosistem ke https://vz.gay dan https://myaccount.vz.gay tanpa jargon teknis Cloudflare/D1/R2 di UI publik.
```

---

## E. `nurdb` (`nurdb.vz.gay`) — Worker `nurdb`

```text
Integrasikan proyek nurdb (Worker: nurdb, domain: nurdb.vz.gay) dengan Akun VZ (accounts.vz.gay) menggunakan OIDC PKCE (S256) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Tambahkan klien OIDC PKCE (S256) menuju https://accounts.vz.gay dan validasi token via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
2. Tambah endpoint internal read-only GET /internal/v1/user-summary?serviceId=nurdb&domain=nurdb.vz.gay (verifikasi constant-time header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET):
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query STRICTLY READ-ONLY (SELECT berparameter WHERE milik user; nol mutasi) untuk menghitung koleksi/entri tersimpan milik user.
   - Kembalikan JSON standar { serviceId: "nurdb", hasActivity, summaryId, summaryEn, highlights, lastActivityAt }.
3. Tautkan tombol profil pengguna ke https://myaccount.vz.gay tanpa jargon teknis server di UI publik.
```
