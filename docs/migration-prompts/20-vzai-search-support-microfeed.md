# Prompt Migrasi — `vzai-landingpage`, `search-engine`, `vzsupport`, & `microfeed`

File ini memuat **4 blok prompt terpisah** (1 blok = 1 repo) agar mudah disalin satu per satu ke Google AI Studio, Antigravity IDE, atau GitHub Copilot.

---

## A. `vzai-landingpage` (`ai.vz.gay`, `chat.ai.vz.gay`) — Worker `vz-ai`

```text
Migrasi proyek vzai-landingpage (Worker: vz-ai, domain: ai.vz.gay & chat.ai.vz.gay, React 19 + Vite) ke Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti tombol login / sesi lama dengan OIDC PKCE (S256) menuju https://accounts.vz.gay.
2. Tambah endpoint read-only GET /internal/v1/user-summary (terlindungi header X-VZ-Internal-Secret yang dibandingkan constant-time dengan env.INTERNAL_RPC_SECRET):
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jika ada D1/KV preferensi atau percakapan milik user, lakukan query STRICTLY READ-ONLY (SELECT WHERE milik user; nol mutasi). Jika stateless, kembalikan status siap pakai.
   - Kembalikan JSON:
     {
       "serviceId": "vzai",
       "status": "active",
       "headline": "Akses asisten & model VZ AI aktif",
       "itemCount": <angka atau 0>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [{ "label": "Layanan", "value": "ai.vz.gay · chat.ai.vz.gay" }]
     }
3. Tautkan tombol "Akun VZ" di header ke https://myaccount.vz.gay tanpa menampilkan istilah teknis Cloudflare/OIDC/Auth0 di UI publik.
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
