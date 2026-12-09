# Prompt Migrasi — `vzmail` (`mail.vz.gay`, `links.vz.gay`, `imy.li`)

- **Repo:** `github.com/nabhan-rp/vzmail`
- **Cloudflare Worker:** `vzmail`
- **Stack:** React 19 + Vite + `cloudflare/worker-mail-links.ts` + D1 (`bio_profiles`, `bio_pages`, `bio_links`, `shortlinks`, `retired_shortlink_slugs`, `mail_blocklist`)
- **Domain:** `mail.vz.gay`, `links.vz.gay`, `imy.li`, `*.imy.li`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzmail (Worker: vzmail, domain: mail.vz.gay, links.vz.gay, imy.li, React 19 + Vite + cloudflare/worker-mail-links.ts) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan integrasikan secara read-only dengan myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan klien OIDC PKCE (S256) menuju https://accounts.vz.gay:
   - Validasi JWT Access/ID Token di worker-mail-links.ts menggunakan JWKS dari https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding ke worker vzaccounts).
   - Gunakan Dual-Identity Lookup agar user lama tidak kehilangan halaman bio maupun shortlink:
     Saat mencari kepemilikan baris di bio_profiles, bio_pages, bio_links, shortlinks, dan mail_blocklist, cocokkan owner_sub / user_id terhadap sub baru dari accounts.vz.gay, legacy_auth0_sub (klaim opsional), serta email utama / alamat @vz.gay.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary?serviceId=<mail|links>&domain=<domain>
   - Verifikasi header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET (constant-time, tolak 401 jika tidak valid).
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId ("mail" atau "links").
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user; dilarang keras menulis/mengubah data):
     * Jika serviceId === "links": hitung shortlinks aktif (tabel shortlinks) dan halaman/tautan bio aktif (tabel bio_pages / bio_links), lalu kembalikan ringkasan khusus VZ Links (links.vz.gay / imy.li).
     * Jika serviceId === "mail" (atau default): ambil alamat @imy.li / @vz.gay aktif serta status filter/blocklist (mail_blocklist), lalu kembalikan ringkasan khusus VZ Mail (mail.vz.gay).
   - Kembalikan JSON:
     {
       "serviceId": "<mail atau links>",
       "hasActivity": true,
       "summaryId": "<contoh untuk links: 8 tautan pendek & 1 halaman bio aktif>",
       "summaryEn": "<example for links: 8 shortlinks & 1 active bio page>",
       "highlights": [
         { "labelId": "Tautan pendek", "labelEn": "Shortlinks", "value": "<jumlah>" },
         { "labelId": "Halaman bio", "labelEn": "Bio pages", "value": "<jumlah>" }
       ],
       "lastActivityAt": "<ISO timestamp terbaru atau null>"
     }

3. Tambahkan juga endpoint read-only GET /internal/v1/mail/aliases-summary (terlindungi X-VZ-Internal-Secret) untuk menampilkan daftar alias/routing mail user di halaman myaccount.vz.gay bagian Email & Komunikasi.

4. Di UI navbar mail.vz.gay & links.vz.gay, arahkan tombol "Kelola Akun VZ" ke https://myaccount.vz.gay dan jaga UI publik 100% bebas istilah teknis server/Auth0/Cloudflare.
```
