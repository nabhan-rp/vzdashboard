# Prompt Migrasi — `vzmail` (`mail.vz.gay`, `links.vz.gay`, `imy.li`)

- **Repo:** `github.com/nabhan-rp/vzmail`
- **Cloudflare Worker:** `vzmail`
- **Stack:** React 19 + Vite + `cloudflare/worker-mail-links.ts` + KV (`MAIL_TRANSIT_KV` ephemeral tanpa D1 untuk VZ Mail; `LINKS_KV`) + D1 (`LINKS_DB` / `vzlinks-db` khusus VZ Links: `bio_profiles`, `bio_pages`, `bio_links`, `shortlinks`, `retired_shortlink_slugs`) + R2 (`vzlinks-media`)
- **Domain:** `mail.vz.gay`, `links.vz.gay`, `imy.li`, `*.imy.li`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzmail (Worker: vzmail, domain: mail.vz.gay, links.vz.gay, imy.li, React 19 + Vite + cloudflare/worker-mail-links.ts) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan integrasikan secara read-only dengan myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan klien OIDC PKCE (S256) menuju https://accounts.vz.gay:
   - Validasi JWT Access/ID Token di worker-mail-links.ts menggunakan JWKS dari https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding ke worker vzaccounts).
   - Baca klaim baru dari /oauth/userinfo: `vz_mail` (`username@imy.li`), `vz_mail_activated` (boolean), dan `one_time_username_eligible` (boolean).
   - Gunakan Dual-Identity Lookup agar user lama tidak kehilangan halaman bio maupun shortlink:
     Saat mencari kepemilikan baris di bio_profiles, bio_pages, bio_links, shortlinks, dan mail_blocklist, cocokkan owner_sub / user_id terhadap sub baru dari accounts.vz.gay, legacy_auth0_sub (klaim opsional), serta email utama / alamat @imy.li & @vz.gay.

2. Terapkan Opt-In Consent Gate untuk Aktivasi Kotak Masuk VZ Mail (`mail.vz.gay`):
   - Alamat `username@imy.li` sudah di-reserve (dicadangkan) oleh accounts.vz.gay sejak user mendaftar, namun kotak masuk TIDAK aktif otomatis (`vz_mail_activated === false`) bagi user OAuth/Google atau user yang belum menyetujui aktivasi VZ Mail.
   - Saat user membuka `mail.vz.gay` dengan `vz_mail_activated === false`, tampilkan layar opt-in eksplisit sebelum membuka kotak masuk:
     * Tampilkan alamat `@imy.li` yang sudah dicadangkan untuk akun tersebut.
     * Jika `one_time_username_eligible === true`, tampilkan pengingat halus dengan tautan ke `https://myaccount.vz.gay/?section=personal` agar user dapat mengklaim perubahan username 1× terlebih dahulu jika ingin mengubah alamat `@imy.li`-nya.
     * Wajibkan checkbox persetujuan Syarat & Ketentuan (`https://vz.gay/legal/terms`) serta Kebijakan Privasi (`https://vz.gay/legal/privacy`) yang tidak dicentang secara bawaan.
     * Saat user menekan "Aktifkan VZ Mail", panggil Service Binding `VZACCOUNTS` -> `POST /internal/v1/mail/activate` dengan header `X-VZ-Internal-Secret` dan body `{ "userId": "<sub user>", "acceptTerms": true }`. Setelah sukses, barulah inisialisasi/buka kotak masuk user.
   - Catatan: Layanan VZ Links (`links.vz.gay` / `imy.li` shortlink & bio) tetap dapat digunakan tanpa memaksa aktivasi kotak masuk VZ Mail.

3. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary?serviceId=<mail|links>&domain=<domain>
   - Verifikasi header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET (constant-time, tolak 401 jika tidak valid).
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId ("mail" atau "links").
   - Jalankan pembacaan STRICTLY READ-ONLY (nol mutasi data):
     * Jika serviceId === "links": jalankan query D1 SELECT berparameter di `LINKS_DB` (`vzlinks-db`) untuk menghitung shortlinks aktif (`shortlinks`) dan halaman/tautan bio aktif (`bio_pages` / `bio_links`), lalu kembalikan ringkasan khusus VZ Links (`links.vz.gay` / `imy.li`).
     * Jika serviceId === "mail" (atau default): VZ Mail tidak memakai D1 (hanya ephemeral transit buffer `MAIL_TRANSIT_KV` + R2 `mail-ephemeral/*`), jadi kembalikan alamat `@imy.li` aktif dan status kotak masuk/relay secara read-only tanpa query D1 mail.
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

4. Tambahkan juga endpoint read-only GET /internal/v1/mail/aliases-summary (terlindungi X-VZ-Internal-Secret) untuk menampilkan daftar alias/routing mail user di halaman myaccount.vz.gay bagian Email & Komunikasi.

5. Setelah worker `vzmail` selesai dideploy, uncomment blok `[[services]] binding = "VZMAIL"` di `wrangler.toml` milik `vzaccounts` dan `vzdashboard`.

6. Di UI navbar mail.vz.gay & links.vz.gay, arahkan tombol "Kelola Akun VZ" ke https://myaccount.vz.gay dan jaga UI publik 100% bebas istilah teknis server/Auth0/Cloudflare.
```
