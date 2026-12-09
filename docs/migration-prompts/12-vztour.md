# Prompt Migrasi — `vztour` (VZ Tour — Travel, Maps & Pariwisata)

- **Repo:** `github.com/nabhan-rp/vztour`
- **Cloudflare Worker:** `vztour`
- **Stack:** Next.js 15 (`@opennextjs/cloudflare`) + Service Bindings (`VZCULTURE_SERVICE`, `VZLIBRARY_SERVICE`, `VZBUILDER_SERVICE`, `VZDESK_SERVICE`, `VZLINKS_SERVICE`)
- **Domain:** `tour.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vztour (Worker: vztour, Next.js 15 + @opennextjs/cloudflare, domain: tour.vz.gay) dari @auth0/auth0-spa-js ke Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti @auth0/auth0-spa-js menjadi OIDC Authorization Code + PKCE (S256) menuju https://accounts.vz.gay.
   - Verifikasi token di server/API route via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Pertahankan seluruh Service Binding eksisting (VZCULTURE_SERVICE, VZLIBRARY_SERVICE, VZBUILDER_SERVICE, VZDESK_SERVICE, VZLINKS_SERVICE) dan pastikan penerusan identitas user (sub/email) tetap aman dengan X-VZ-Internal-Secret.
   - Terapkan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar rencana perjalanan, ulasan, dan booking lama user tetap tampil.

2. Tambah Route Handler Internal Read-Only (app/internal/v1/user-summary/route.ts):
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user — nol mutasi) untuk menghitung rencana perjalanan (itinerary), destinasi tersimpan, dan pemesanan user.
   - Kembalikan JSON:
     {
       "serviceId": "vztour",
       "status": "active",
       "headline": "<contoh: 4 rencana perjalanan & 9 tempat tersimpan>",
       "itemCount": <angka>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Rencana perjalanan", "value": "<angka>" },
         { "label": "Destinasi tersimpan", "value": "<angka>" }
       ]
     }

3. Tautkan tombol profil & pengaturan pembayaran perjalanan ke https://myaccount.vz.gay (VZ Pay) tanpa istilah teknis server/Auth0/Service Binding di UI publik.
```
