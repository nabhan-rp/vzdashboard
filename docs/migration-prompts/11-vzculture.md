# Prompt Migrasi — `vzculture` (VZ Culture — Portal Budaya Nusantara & Dunia)

- **Repo:** `github.com/nabhan-rp/vzculture`
- **Cloudflare Worker:** `vzculture`
- **Stack:** Next.js 15 (`@opennextjs/cloudflare`) + D1 (`vz_culture_db`)
- **Domain:** `culture.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzculture (Worker: vzculture, Next.js 15 + @opennextjs/cloudflare, D1: vz_culture_db, domain: culture.vz.gay) dari @auth0/auth0-spa-js ke Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti @auth0/auth0-spa-js menjadi OIDC Authorization Code + PKCE (S256) dengan issuer https://accounts.vz.gay.
   - Verifikasi token di API routes via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Gunakan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar kontribusi artikel budaya & koleksi tersimpan pengguna lama tetap terhubung.

2. Tambah Route Handler Internal Read-Only (app/internal/v1/user-summary/route.ts):
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca identitas user dari header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke vz_culture_db (hanya SELECT berparameter WHERE milik user; nol mutasi).
   - Kembalikan JSON:
     {
       "serviceId": "vzculture",
       "status": "active",
       "headline": "<contoh: 6 koleksi & kontribusi budaya>",
       "itemCount": <angka>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Koleksi budaya", "value": "<angka>" },
         { "label": "Kontribusi", "value": "<angka>" }
       ]
     }

3. Pertahankan kompatibilitas Service Binding jika dipanggil oleh vztour (VZCULTURE_SERVICE), tautkan menu akun ke https://myaccount.vz.gay, dan jaga UI publik bebas jargon teknis.
```
