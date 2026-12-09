# Prompt Migrasi — `vzapp` (VZ App & Play Hub)

- **Repo:** `github.com/nabhan-rp/vzapp`
- **Nama di Cloudflare Dashboard:** `vzapp` (`vzapp.pages.dev` / Worker `vzapp`; di repo `wrangler.toml` lama tertulis `name = "vz-app-play-hub"`)
- **Stack:** React 19 + Vite + `src/worker.ts` & Pages Functions (`functions/*`)
- **Domain:** `app.vz.gay`, `play.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzapp (nama aplikasi di Cloudflare Dashboard: vzapp, domain: app.vz.gay & play.vz.gay, React 19 + Vite) dari @auth0/auth0-react ke OIDC PKCE Akun VZ (accounts.vz.gay) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
0. Samakan nama di wrangler.toml:
   - Ubah `name = "vz-app-play-hub"` menjadi `name = "vzapp"` di wrangler.toml agar 100% sinkron dengan nama aplikasi `vzapp` di Cloudflare Dashboard.

1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay untuk app.vz.gay dan play.vz.gay.
   - Validasi token di backend (`src/worker.ts` dan `functions/*`) via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Pertahankan aplikasi terpasang/favorit dan ulasan lama user via dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail).

2. Tambah Endpoint Internal Read-Only untuk myaccount.vz.gay:
   - Route: GET /internal/v1/user-summary?serviceId=<app|play>&domain=<domain> (sediakan di `src/worker.ts` sekaligus di Pages Function `functions/internal/v1/user-summary.ts` agar tetap jalan baik saat dideploy sebagai Cloudflare Pages `vzapp.pages.dev` maupun Cloudflare Worker `vzapp`).
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId ("app" atau "play").
   - Jalankan query STRICTLY READ-ONLY (SELECT berparameter WHERE milik user; nol mutasi):
     * Jika serviceId === "play": hitung game/hiburan tersimpan & pencapaian di play.vz.gay.
     * Jika serviceId === "app" (default): hitung aplikasi tersimpan/dirilis di app.vz.gay.
   - Kembalikan JSON:
     {
       "serviceId": "<app atau play>",
       "hasActivity": true,
       "summaryId": "<contoh: 6 aplikasi tersimpan di koleksi Anda>",
       "summaryEn": "<example: 6 apps saved in your collection>",
       "highlights": [
         { "labelId": "Item tersimpan", "labelEn": "Saved items", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp atau null>"
     }

3. Tautkan tombol profil pengguna ke https://myaccount.vz.gay dan jaga UI publik 100% bebas istilah teknis Cloudflare/Auth0/OIDC.
```
