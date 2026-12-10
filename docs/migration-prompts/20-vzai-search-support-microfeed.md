# Prompt Migrasi — `vzai-landingpage`, `search-engine`, `vzsupport`, & `microfeed`

File ini memuat **4 blok prompt terpisah** (1 blok = 1 repo) agar mudah disalin satu per satu ke Google AI Studio, Antigravity IDE, atau GitHub Copilot.

---

## A. `vzai-landingpage` (`ai.vz.gay`) — Cloudflare Pages (Landing Page Publik, Bukan CF Workers)

> **Catatan Arsitektur (Terverifikasi dari `github.com/nabhan-rp/vzai-landingpage`):**
> - Repo ini dideploy ke **Cloudflare Pages** (`wrangler.toml` memakai `pages_build_output_dir = "dist"` dengan `functions/_middleware.js` dan `public/_redirects`), **bukan** Cloudflare Workers.
> - Aplikasi berupa *landing page* publik statis (React 19 + Vite: pratinjau chat statis, roadmap, formulir waitlist di `localStorage`, serta `Footer` yang sudah menautkan `https://myaccount.vz.gay` & `https://vz.gay`) **tanpa database D1/KV dan tanpa login akun**.
> - Karena bukan Cloudflare Worker dan bersifat **Akses Publik**, `vzdashboard` **tidak** memakai Service Binding `VZAI` maupun endpoint `/internal/v1/user-summary` untuk repo ini.
> - Integrasi OIDC PKCE (`accounts.vz.gay`) nantinya cukup dipasang pada repo aplikasi chat interaktif `chat.ai.vz.gay` ketika aplikasi chat tersebut dibangun/dideploy terpisah.

```text
Rapikan proyek vzai-landingpage (Cloudflare Pages: pages_build_output_dir = "dist", functions/_middleware.js, domain: ai.vz.gay, React 19 + Vite) agar 100% sinkron dengan ekosistem Akun VZ tanpa mengubah arsitektur Cloudflare Pages-nya.

TUGAS WAJIB:
1. Hapus sisa variabel placeholder Auth0 lama (VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID, VITE_AUTH0_REDIRECT_URI) di file .env.example dan ganti dengan referensi ekosistem VZ:
   - VITE_VZ_ACCOUNTS_URL="https://accounts.vz.gay"
   - VITE_ACCOUNT_PORTAL_URL="https://myaccount.vz.gay"
2. Pertahankan konfigurasi Cloudflare Pages apa adanya (pages_build_output_dir = "dist", public/_redirects, public/_headers, serta functions/_middleware.js dengan guard header X-Proxy-Origin: vz-wildcard-proxy). JANGAN mengubahnya menjadi Cloudflare Worker dan JANGAN membuat endpoint /internal/v1/user-summary karena ini halaman publik statis tanpa database user.
3. Pastikan seluruh tautan akun di Footer / TopBar / StatusModal mengarah ke https://myaccount.vz.gay dan https://vz.gay tanpa menampilkan istilah teknis server/Auth0/Cloudflare di UI publik.
```

---

## B. `search-engine` (`search.vz.gay`) — Cloudflare Pages `searchgay` (`searchgay.pages.dev`)

```text
Integrasikan proyek search-engine (Cloudflare Pages: searchgay / searchgay.pages.dev, Pages Functions di folder functions/, domain: search.vz.gay) dengan Akun VZ (accounts.vz.gay) secara opsional (pencarian tetap bisa dipakai publik tanpa login, namun user yang masuk bisa menyimpan preferensi di browser/akun).

TUGAS WAJIB:
1. Tambahkan dukungan OIDC PKCE (S256) opsional ke https://accounts.vz.gay untuk menyimpan preferensi pencarian (bahasa, safe-search, tampilan).
2. Pertahankan struktur Cloudflare Pages (`index.html`, `js/`, `css/`, `functions/`) untuk project `searchgay` (`searchgay.pages.dev`). Karena `search.vz.gay` berstatus Akses Publik di myaccount.vz.gay dan berjalan di Cloudflare Pages, tidak diperlukan Workers Service Binding.
3. Tautkan ikon profil / menu aplikasi di pojok kanan atas search.vz.gay ke https://myaccount.vz.gay tanpa istilah teknis di UI publik.
```

---

## C. `vzsupport` (`support.vz.gay`) — Worker `vzsupport` (`apps/support-worker`)

> **Catatan Arsitektur (Terverifikasi dari `github.com/nabhan-rp/vzsupport`):**
> - **Admin / Technician Console (`/admin`, `/api/tickets`, `/api/tickets/:id/close`)**: Sudah diamankan dengan **Cloudflare One / Cloudflare Access** (`requireStaffAccess` memverifikasi header `cf-access-jwt-assertion` RS256 terhadap `ACCESS_TEAM_DOMAIN = "nabhanrp.cloudflareaccess.com"` & `ACCESS_AUD`). **JANGAN diubah atau diganti!**
> - **Portal Bantuan Publik (`/`, `/api/public/tickets`, `/api/public/tickets/status`)**: Tetap bisa diakses **tanpa login** oleh masyarakat umum (dilindungi Turnstile `0x4AAAAAAGWaOorjmzmCqhEP` + cek status dengan kode `VZ-YYYY-NNNNNN` & email).
> - **Login Akun VZ Bersifat Opsional (ala Google Support)**: Pengunjung umum tetap bisa membuat/mengecek tiket tanpa login, namun pengguna yang memilih masuk dengan **Akun VZ (`accounts.vz.gay`)** otomatis terisi nama & emailnya, tiketnya ditandai sebagai **Pengguna Akun VZ Terverifikasi** (dibedakan dari pengunjung publik/umum di konsol `/admin`), dan daftar tiket miliknya langsung tampil di `support.vz.gay` maupun di ringkasan `myaccount.vz.gay`.

```text
Integrasikan proyek vzsupport (Worker: vzsupport, config: apps/support-worker/wrangler.jsonc, kode: apps/support-worker/src/index.js, D1: SUPPORT_DB / vz_support_db, domain: support.vz.gay) dengan login Akun VZ opsional (ala Google Support: membedakan pengunjung publik/umum vs pengguna Akun VZ) serta endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. PERTAHANKAN 100% Cloudflare One / Cloudflare Access untuk Admin:
   - JANGAN mengubah atau menghapus `requireStaffAccess(request, env)` (`cf-access-jwt-assertion`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`) pada route `/admin`, `GET/POST /api/tickets`, dan `POST /api/tickets/:id/close`.
   - Pertahankan juga alur publik tanpa login pada `POST /api/public/tickets` (Turnstile) dan `GET /api/public/tickets/status` (`VZ-YYYY-NNNNNN` + email).

2. Tambahkan Login Akun VZ Opsional untuk Pelapor (Membedakan Publik/Umum vs Pengguna Akun VZ):
   - Tambahkan kolom opsional pada `apps/support-worker/schema.sql` (beserta migrasi aman):
     * `reporter_type TEXT NOT NULL DEFAULT 'public' CHECK (reporter_type IN ('public', 'vz_account'))`
     * `vz_user_sub TEXT DEFAULT NULL`
     * `vz_username TEXT DEFAULT NULL`
   - Di halaman `customerPortalPage()` (`/`), sediakan tombol opsional "Masuk dengan Akun VZ" (OIDC PKCE S256 ke `https://accounts.vz.gay`):
     * Jika tidak login: pengunjung tetap bisa mengirim tiket sebagai **Publik / Umum** (`reporter_type = 'public'`).
     * Jika login dengan Akun VZ: isi otomatis nama & email pelapor, tandai tiket baru sebagai **Pengguna Akun VZ** (`reporter_type = 'vz_account'`, simpan `vz_user_sub` & `vz_username` setelah token diverifikasi), dan tampilkan daftar tiket milik akun tersebut secara langsung.
   - Di halaman `/admin` (`technicianPage()`), tampilkan badge pembeda pada kartu tiket: `VZ ACCOUNT (@username)` vs `PUBLIC / UMUM` agar teknisi langsung tahu apakah pemohon adalah pengguna Akun VZ atau publik umum.

3. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: `GET /internal/v1/user-summary?serviceId=support&domain=support.vz.gay` di `apps/support-worker/src/index.js`
   - Verifikasi header `X-VZ-Internal-Secret` secara constant-time terhadap `env.INTERNAL_RPC_SECRET` (tolak 401 jika tidak cocok).
   - Baca header `X-VZ-User-Sub`, `X-VZ-Legacy-Sub`, `X-VZ-User-Email`, `X-VZ-Mail`.
   - Jalankan query D1 STRICTLY READ-ONLY ke `env.SUPPORT_DB` (SELECT berparameter WHERE `vz_user_sub = ?1 OR lower(reporter_email) IN (lower(?2), lower(?3))` — nol mutasi) untuk menghitung jumlah tiket `open` dan `closed` milik user tersebut.
   - Kembalikan JSON:
     {
       "serviceId": "support",
       "hasActivity": <true jika total tiket > 0, false jika 0>,
       "summaryId": "<contoh: 1 tiket bantuan terbuka · 2 selesai, atau Belum ada tiket bantuan aktif>",
       "summaryEn": "<example: 1 open support ticket · 2 closed, or No active support tickets>",
       "highlights": [
         { "labelId": "Tiket terbuka", "labelEn": "Open tickets", "value": "<angka>" },
         { "labelId": "Tiket selesai", "labelEn": "Closed tickets", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp tiket terbaru atau null>"
     }

4. Tambahkan tautan ke `https://myaccount.vz.gay` dan `https://vz.gay` di header/footer `customerPortalPage()` tanpa menampilkan jargon teknis server di antarmuka publik.
```

---

## D. `microfeed` (`blog.vz.gay`) — Worker `microfeed` (Akses Publik)

> **Catatan Klasifikasi di `myaccount.vz.gay`:** `blog.vz.gay` dan `search.vz.gay` ditampilkan dengan label **Akses Publik** (tidak memerlukan data akun konsumen). Integrasi di bawah khusus untuk login penulis/admin blog.

```text
Integrasikan proyek microfeed (Worker: microfeed, Astro + React + D1 FEED_DB + R2 MEDIA_BUCKET, domain: blog.vz.gay) dengan Akun VZ (accounts.vz.gay) untuk autentikasi admin/penulis.

TUGAS WAJIB:
1. Hubungkan autentikasi admin/penulis microfeed ke OIDC PKCE (S256) https://accounts.vz.gay (menggantikan login lama) dengan validasi JWKS atau Service Binding VZACCOUNTS.
2. Pastikan pembaca publik tetap dapat membaca seluruh artikel & RSS feed tanpa login.
3. Pastikan footer/navbar blog.vz.gay menautkan portal ekosistem ke https://vz.gay dan https://myaccount.vz.gay tanpa jargon teknis Cloudflare/D1/R2 di UI publik.
```

---

## E. `nurdb` (`nurdb.vz.gay`) — Worker `nurdb`

```text
Integrasikan proyek nurdb (Worker: nurdb, domain: nurdb.vz.gay) dengan Akun VZ (accounts.vz.gay) menggunakan OIDC PKCE (S256) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Tambahkan klien OIDC PKCE (S256) menuju https://accounts.vz.gay dan validasi token via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
2. Tambah endpoint internal read-only GET /internal/v1/user-summary?serviceId=nurdb&domain=nurdb.vz.gay (verifikasi constant-time header X-VZ-Internal-Secret terhadap env.INTERNAL_RPC_SECRET):
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query STRICTLY READ-ONLY (SELECT berparameter WHERE milik user; nol mutasi) untuk menghitung koleksi/entri tersimpan milik user.
   - Kembalikan JSON standar { serviceId: "nurdb", hasActivity, summaryId, summaryEn, highlights, lastActivityAt }.
3. Tautkan tombol profil pengguna ke https://myaccount.vz.gay tanpa jargon teknis server di UI publik.
```
