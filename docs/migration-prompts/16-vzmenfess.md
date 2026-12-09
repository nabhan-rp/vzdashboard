# Prompt Migrasi — `vzmenfess` (VZ Menfess Platform)

- **Repo:** `github.com/nabhan-rp/vzmenfess`
- **Cloudflare Worker:** `vzmenfess`
- **Stack:** React 19 + Vite + PWA + D1 (`vz_menfess_db`: `sso_profiles` dengan PK `auth0_sub`, `menfess_posts`, `qa_messages`)
- **Domain:** `menfess.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzmenfess (Worker: vzmenfess, D1: vz_menfess_db, tabel: sso_profiles dengan PK auth0_sub, menfess_posts, qa_messages, React 19 + Vite + PWA) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay.
   - Validasi token di Worker via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.

2. Migrasi Aman Tabel sso_profiles (Tanpa Memutus Data Lama):
   - Tabel sso_profiles memakai auth0_sub sebagai primary key.
   - Tambahkan kolom opsional vz_sub (atau dukung pencocokan auth0_sub IN (vzSub, legacyAuth0Sub) / email) sehingga pengguna lama yang masuk via accounts.vz.gay tetap langsung terhubung ke menfess_posts dan kotak qa_messages mereka tanpa kehilangan riwayat pesan.

3. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user — jaga anonimitas pengirim lain, kembalikan hanya jumlah kiriman & pesan masuk milik user):
     * COUNT(*) dari menfess_posts milik user
     * COUNT(*) dari qa_messages milik user
   - Kembalikan JSON:
     {
       "serviceId": "vzmenfess",
       "status": "active",
       "headline": "<contoh: 5 kiriman menfess & 11 pesan Q&A>",
       "itemCount": <total post + qa>,
       "lastActivityAt": "<ISO timestamp terbaru atau null>",
       "highlights": [
         { "label": "Kiriman menfess", "value": "<angka>" },
         { "label": "Pesan Q&A", "value": "<angka>" }
       ]
     }

4. Arahkan tombol profil di menfess.vz.gay ke https://myaccount.vz.gay tanpa menampilkan istilah teknis server/Auth0/D1 di antarmuka publik.
```
