# Prompt Migrasi — `vzforum` & `flarum-serverless` (VZ Forum)

- **Repo:** `github.com/nabhan-rp/vzforum` (dan `flarum-serverless`)
- **Cloudflare Worker:** `vzforum`
- **Stack:** Cloudflare Containers (`FlarumContainer` PHP/Flarum) + D1 (`vz-forum-db`) + R2 (`vz-forum-assets`) + KV
- **Domain:** `forum.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzforum / flarum-serverless (Worker: vzforum, FlarumContainer PHP/Flarum, D1: vz-forum-db, R2: vz-forum-assets, KV, domain: forum.vz.gay) dari AUTH0_DOMAIN lama ke OIDC Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti konfigurasi AUTH0_DOMAIN di Worker dan ekstensi OAuth/OIDC Flarum agar mengarah ke issuer https://accounts.vz.gay:
   - Discovery: https://accounts.vz.gay/.well-known/openid-configuration
   - Cocokkan email utama / alamat @vz.gay pengguna saat login OIDC agar akun member Flarum yang sudah ada sebelumnya otomatis tersambung tanpa membuat akun duplikat.
   - CATATAN PENTING FILE PHP: Jika perlu membuat contoh file konfigurasi atau ekstensi PHP Flarum baru di dalam repo ini, SELALU beri akhiran .txt (contoh: flarum_vz_oidc_provider.php.txt), jangan menuliskan file .php mentah langsung jika diminta sistem.

2. Tambah Endpoint Internal Read-Only di edge Worker vzforum (sebelum meneruskan ke container):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke vz-forum-db (SELECT berparameter WHERE email IN (?, ?) atau user_id — nol mutasi) untuk menghitung diskusi dan balasan milik pengguna di forum.
   - Kembalikan JSON:
     {
       "serviceId": "vzforum",
       "status": "active",
       "headline": "<contoh: 4 diskusi & 19 balasan komunitas>",
       "itemCount": <total diskusi + balasan>,
       "lastActivityAt": "<ISO timestamp terbaru atau null>",
       "highlights": [
         { "label": "Diskusi dibuat", "value": "<angka>" },
         { "label": "Balasan forum", "value": "<angka>" }
       ]
     }

3. Tautkan link pengaturan profil/sandi di forum.vz.gay ke https://myaccount.vz.gay dan bersihkan antarmuka publik dari istilah teknis Cloudflare/Container/Auth0/D1.
```
