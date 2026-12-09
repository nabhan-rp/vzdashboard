# Prompt Migrasi — `vz.gay` (Portal Utama Ekosistem VZ)

- **Repo:** `github.com/nabhan-rp/vz.gay`
- **Cloudflare Worker:** `vz-gay`
- **Stack:** React 19 + Vite + Cloudflare Pages/Worker + D1 (`vz_portal_db`)
- **Domain:** `vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vz.gay (Worker: vz-gay, D1: vz_portal_db, React 19 + Vite) dari integrasi Auth0 lama ke sistem identitas terpadu Akun VZ (accounts.vz.gay) dan hubungkan ke portal terpadu myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti seluruh konfigurasi Auth0 lama (AUTH0_DOMAIN / @auth0/*) menjadi klien OIDC Authorization Code + PKCE (S256) ke issuer https://accounts.vz.gay:
   - Discovery: https://accounts.vz.gay/.well-known/openid-configuration
   - Client ID: vz-portal-web (dari env VITE_VZ_OIDC_CLIENT_ID / VZ_OIDC_CLIENT_ID)
   - Scopes: openid profile email
   - Redirect URI: https://vz.gay/auth/callback
   - Simpan state & PKCE verifier di sessionStorage / HttpOnly cookie, jangan pernah menaruh client secret di frontend.

2. Sinkronisasi Katalog Layanan & Navigasi Akun:
   - Pastikan src/data/services.ts menautkan tombol "Kelola Akun VZ" dan avatar pengguna di navbar langsung ke https://myaccount.vz.gay.
   - Pastikan link "Masuk" / "Daftar" diarahkan ke https://accounts.vz.gay.
   - Pastikan tidak ada referensi WHOIS/registrar domain lama maupun istilah teknis server/Cloudflare/OIDC di teks UI publik.

3. Tambahkan Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET (tolak 401 jika tidak cocok).
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY (hanya SELECT berparameter WHERE milik user tersebut — jangan pernah melakukan INSERT/UPDATE/DELETE) untuk membaca bookmark/layanan favorit atau preferensi portal user di vz_portal_db (mendukung pencocokan user_sub, legacy auth0 sub, maupun email agar data lama tetap terbaca).
   - Kembalikan JSON:
     {
       "serviceId": "vz-portal",
       "status": "active",
       "headline": "<ringkasan singkat layanan tersimpan>",
       "itemCount": <angka>,
       "lastActivityAt": "<ISO string atau null>",
       "highlights": [{ "label": "Layanan favorit", "value": "<angka>" }]
     }

4. Update wrangler.toml / .env.example tanpa menyimpan secret asli. Berikan daftar perintah wrangler secret put yang diperlukan.
```
