# Prompt Migrasi — `vzconvert` (VZ Convert File & Code Converter)

- **Repo:** `github.com/nabhan-rp/vzconvert`
- **Cloudflare Worker:** `vzconvert`
- **Stack:** React 19 + Vite + PWA + D1 (`vz-convert-db`, binding `CONVERT_DB`) + KV (`CONVERT_KV`) + R2 (`vz-convert-temp`)
- **Domain:** `convert.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzconvert (Worker: vzconvert, D1: vz-convert-db / CONVERT_DB, KV: CONVERT_KV, R2: vz-convert-temp, React 19 + Vite + PWA) dari @auth0/auth0-spa-js ke Akun VZ (accounts.vz.gay) dan integrasikan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-spa-js dan ganti dengan klien OIDC PKCE (S256) menuju https://accounts.vz.gay:
   - Redirect URI: https://convert.vz.gay/auth/callback
   - Verifikasi token di Worker menggunakan JWKS https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding VZACCOUNTS).
   - Pertahankan akses riwayat konversi/preset lama melalui dual-identity lookup (sub baru, legacyAuth0Sub, primaryEmail, vzMail).

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke CONVERT_DB (hanya SELECT berparameter WHERE milik user; nol mutasi D1/KV/R2):
     * Hitung jumlah tugas konversi atau preset tersimpan milik user & timestamp aktivitas terakhir.
   - Kembalikan JSON:
     {
       "serviceId": "vzconvert",
       "status": "active",
       "headline": "<contoh: 9 konversi berkas & kode terakhir>",
       "itemCount": <angka>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Riwayat konversi", "value": "<angka>" },
         { "label": "Preset tersimpan", "value": "<angka>" }
       ]
     }

3. Tautkan tombol profil di header convert.vz.gay ke https://myaccount.vz.gay dan pastikan antarmuka publik bebas istilah teknis Cloudflare/D1/R2/Auth0.
```
