# Prompt Migrasi — `vzfithealth` (VZ Fit & VZ Health)

- **Repo:** `github.com/nabhan-rp/vzfithealth`
- **Cloudflare Worker:** `vzfithealth`
- **Stack:** Next.js 15 (`@opennextjs/cloudflare`) + 2 D1 Databases
- **Domain:** `fit.vz.gay`, `health.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzfithealth (Worker: vzfithealth, Next.js 15 + @opennextjs/cloudflare, domain: fit.vz.gay & health.vz.gay) dari @auth0/auth0-spa-js ke Akun VZ (accounts.vz.gay) dan sediakan ringkasan kebugaran read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-spa-js dan ganti dengan OIDC Authorization Code + PKCE (S256) ke issuer https://accounts.vz.gay untuk fit.vz.gay dan health.vz.gay.
   - Verifikasi token di server/API route via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Terapkan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar catatan olahraga & kesehatan pengguna sebelumnya tetap terbaca.

2. Tambah Route Handler Internal Read-Only (app/internal/v1/user-summary/route.ts):
   - Route: GET /internal/v1/user-summary?serviceId=<fit|health>&domain=<domain>
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId ("fit" atau "health").
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user — perhatikan privasi data kesehatan: kembalikan HANYA angka ringkas jumlah catatan/target, jangan kembalikan detail medis sensitif):
     * Jika serviceId === "fit": hitung log latihan/olahraga di D1 Fit milik user.
     * Jika serviceId === "health": hitung ringkasan catatan kesehatan/check-in di D1 Health milik user.
   - Kembalikan JSON:
     {
       "serviceId": "<fit atau health>",
       "hasActivity": true,
       "summaryId": "<contoh: 14 catatan kebugaran tercatat>",
       "summaryEn": "<example: 14 fitness logs recorded>",
       "highlights": [
         { "labelId": "Catatan aktivitas", "labelEn": "Activity logs", "value": "<angka>" },
         { "labelId": "Target aktif", "labelEn": "Active goals", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp atau null>"
     }

3. Tautkan tombol profil di fit.vz.gay & health.vz.gay ke https://myaccount.vz.gay tanpa menampilkan istilah teknis server/Auth0/D1 di UI publik.
```
