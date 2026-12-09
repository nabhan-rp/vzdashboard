# Prompt Migrasi — `vzapp` (VZ App & Play Hub)

- **Repo:** `github.com/nabhan-rp/vzapp`
- **Cloudflare Worker:** `vz-app-play-hub`
- **Stack:** React 19 + Vite
- **Domain:** `app.vz.gay`, `play.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzapp (Worker: vz-app-play-hub, domain: app.vz.gay & play.vz.gay, React 19 + Vite) dari @auth0/auth0-react ke OIDC PKCE Akun VZ (accounts.vz.gay) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay untuk app.vz.gay dan play.vz.gay.
   - Validasi token di Worker via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Pertahankan aplikasi terpasang/favorit dan ulasan lama user via dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail).

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary?serviceId=<app|play>&domain=<domain>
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
