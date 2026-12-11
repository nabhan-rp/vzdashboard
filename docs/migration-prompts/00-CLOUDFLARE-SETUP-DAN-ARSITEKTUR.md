# Panduan Arsitektur Cloudflare, Setup `myaccount.vz.gay`, & Migrasi Seluruh Ekosistem VZ

Dokumen ini adalah panduan pusat untuk menjalankan portal **`myaccount.vz.gay` (`vzdashboard`)** sebagai satu dashboard terpadu bergaya Microsoft Account bagi **seluruh 64 layanan di ekosistem VZ (`vz.gay`) — terdiri atas 37 layanan aktif (sinkron 1:1 dengan `vz.gay/services/live`) dan 27 layanan dalam pengembangan**, sekaligus mempersiapkan fondasi *plug-and-play* bagi **`profile.vz.gay`**, **`pay.vz.gay`**, **`platform.vz.gay`**, dan **`dev.vz.gay`**.

---

## 1. Prinsip Arsitektur Utama

1. **Single Source of Truth Identitas (`accounts.vz.gay`) & Handle Reservation vs. Opt-In VZ Mail (`@imy.li`)**
   - Hanya `vzaccounts` (`accounts.vz.gay`) yang menerbitkan sesi autentikasi, token OIDC/OAuth 2.0 (PKCE), dan mengelola kredensial (password, 2FA TOTP, Passkey, social login).
   - Setiap Akun VZ langsung mencadangkan (*reserve*) handle `@username` beserta alamat `username@imy.li` agar tidak diambil pihak lain, tetapi kotak masuk VZ Mail **tidak aktif otomatis (`vz_mail_activated = 0`)** hingga pengguna secara sadar menyetujui Syarat & Ketentuan serta Kebijakan Privasi (di form daftar manual `accounts.vz.gay`, lewat dasbor `myaccount.vz.gay`, atau nanti saat membuka `mail.vz.gay`).
   - Mutasi klaim perubahan username 1× (`POST /api/dashboard/username/claim`) dan aktivasi opt-in VZ Mail (`POST /api/dashboard/vzmail/activate`) di `myaccount.vz.gay` didelegasikan langsung ke `vzaccounts` via Service Binding (`POST /internal/v1/username/claim` & `POST /internal/v1/mail/activate`), sekaligus menyinkronkan tombstone `retired_usernames` dan status `vz_mail_activated` dari `POST /internal/v1/security/overview` + `/oauth/userinfo`.
   - `vzdashboard` (`myaccount.vz.gay`) dan seluruh layanan berakun di ekosistem VZ bertindak sebagai **OIDC Public/Confidential Client** ke `accounts.vz.gay`.

2. **Parent-Worker Multiplexing (1 Worker → Multi-Subdomain Card) & Strictly Read-Only**
   - Portal `myaccount.vz.gay` menampilkan **64 kartu layanan lengkap** (37 aktif + 27 dalam pengembangan) yang terbagi ke 3 klasifikasi akses:
     - **Layanan Berakun (`account`)**: Terhubung ke Akun VZ dan menampilkan ringkasan aktivitas personal secara *strictly read-only*.
     - **Akses Publik (`public`)**: Layanan terbuka tanpa data akun pribadi konsumen (misalnya `blog.vz.gay` / `microfeed` dan `search.vz.gay` / `search-engine`).
     - **Showcase & Mitra (`showcase`)**: 6 aplikasi showcase aktif di ekosistem (`WiyataxLMS`, `OmniPost AI`, `SkripX`, `LoveLogic AI`, `Mari Menulis`, `Republik Jomokerto`).
   - Untuk 1 repo/Worker yang melayani beberapa kartu subdomain sekaligus, `vzdashboard` memanggil **1 Service Binding induk yang sama** dengan parameter query `?serviceId=<id>&domain=<domain>` pada `GET /internal/v1/user-summary`:
     - `VZMAIL` (`vzmail`) → `mail` (`mail.vz.gay`), `links` (`links.vz.gay`, `imy.li`)
     - `VZBUILDER` (`vzbuilder`) → `builder` (`builder.vz.gay`), `go-blog` (`go-blog.vz.gay`), `business` (`business.vz.gay`)
     - `VZLIBRARY` (`vzlibrary`) → `library`, `books`, `comic`, `manga`, `science-knowledge` (`library/books/comic/manga/science.vz.gay`)
     - `VZFITHEALTH` (`vzfithealth`) → `fit` (`fit.vz.gay`), `health` (`health.vz.gay`)
     - `VZAPP` (`vzapp`) → `app` (`app.vz.gay`), `play` (`play.vz.gay`)
   - **Metode Utama (Direkomendasikan): Cloudflare Workers Service Binding (`GET /internal/v1/user-summary?serviceId=<id>&domain=<domain>`)**
     - Komunikasi langsung antar-Worker Cloudflare (`zero public egress`, latensi < 5ms).
     - Diamankan dengan header `X-VZ-Internal-Secret` (`INTERNAL_RPC_SECRET`) + validasi identitas user (`X-VZ-User-Sub`, `X-VZ-Legacy-Sub`, `X-VZ-User-Email`, `X-VZ-Mail`).
     - Setiap Worker layanan cukup mengekspor 1 endpoint `GET /internal/v1/user-summary` yang membaca `?serviceId=` dan **hanya mengembalikan ringkasan read-only milik user tersebut**.
   - **Metode Alternatif/Fallback: Direct Read-Only D1 Binding (`SVC_*_DB`)**
     - Jika beberapa Worker belum selesai dimigrasi, `vzdashboard` dapat membaca langsung D1 milik layanan tersebut secara **strictly read-only** (mis. `links` di `SVC_LINKS_DB` / `vzlinks-db` — sedangkan VZ Mail tidak memakai D1 karena ephemeral KV — atau `books`/`comic`/`manga`/`science-knowledge` di `SVC_LIBRARY_DB`).
     - Setiap query D1 wajib melewati guard `assertReadOnlyUserSelectSql` di `src/lib/dashboardCore.ts` dan `cloudflare/ecosystemAggregator.ts`: hanya mengizinkan satu statement `SELECT` tunggal dengan `WHERE` berparameter (`?`) yang terikat ke identitas user, menolak mutasi (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `PRAGMA`, multi-statement `;`), dan tidak pernah menulis balik.
   - **Pengecualian Non-Cloudflare (`wonderplace`)**:
     - `wonderplace.vz.gay` berjalan di hosting eksternal (HTML/PHP), bukan Cloudflare Workers. Integrasinya hanya lewat OIDC PKCE / redirect HTTPS ke `accounts.vz.gay` — tidak memakai Workers Service Binding.

3. **Dual-Identity Read Resolution (Kompatibilitas Penuh Auth0 Lama)**
   - Karena sebagian besar repo VZ sebelumnya menggunakan Auth0 (`auth0|...`, `google-oauth2|...`), setiap layanan dan `vzdashboard` membaca kandidat identitas secara bersamaan via `buildUserIdentityCandidates`:
     1. `vzSub` (sub baru dari `accounts.vz.gay`)
     2. `legacyAuth0Sub` (disimpan di `user_profiles.legacy_auth0_sub` saat migrasi)
     3. `primaryEmail` & `vzMail` (`username@imy.li`)
   - Data lama milik pengguna di seluruh layanan (dokumen VZ Desk, skor VZ Games, bio VZ Links, post VZ Menfess, dll.) **tidak hilang** saat beralih dari Auth0 ke `accounts.vz.gay`.

4. **Pemisahan Database Penagihan (`vzpay-billing-db`) vs. Payment Gateway (`vzpay-db`)**
   - Seluruh referensi lama WHOIS / registrar domain / WHMCS telah dibersihkan total.
   - Tabel `user_billing_profiles` dipisahkan ke D1 tersendiri **`vzpay-billing-db` (`BILLING_DB`, `cloudflare/schema-billing.sql`)**: pengguna mengubah alamat penagihan, nomor telepon, NPWP, preferensi struk digital (`paperless_receipt_default`), dan perpanjangan otomatis (`auto_renew_default`) langsung dari **`myaccount.vz.gay` (Single Writer)**.
   - Worker **`pay.vz.gay` (`vzpay`)** bertindak sebagai *payment gateway executor* yang membaca `vzpay-billing-db` secara **read-only** (via binding D1 read-only atau Service Binding `GET /internal/v1/billing/profile`), sambil menjaga transaksi inbound/outbound, daftar merchant, kategori layanan berbayar, serta integrasi API **`tripay.co.id`** di D1 finansial terpisah miliknya sendiri (**`vzpay-db`**).

---

## 2. Langkah Setup & Revisi Cloudflare untuk `vzdashboard` (`myaccount.vz.gay`)

### A. Provisioning Resource Cloudflare

```bash
# 1. Buat database D1 khusus myaccount.vz.gay (profil, privasi publik, perangkat, log)
wrangler d1 create vzdashboard-db

# 1b. Buat database D1 khusus profil alamat penagihan VZ Pay (`BILLING_DB`)
wrangler d1 create vzpay-billing-db

# 2. Terapkan kedua schema D1 (database baru)
wrangler d1 execute vzdashboard-db --remote --file=./cloudflare/schema.sql
wrangler d1 execute vzpay-billing-db --remote --file=./cloudflare/schema-billing.sql

# 2b. Jika vzdashboard-db sudah pernah dibuat sebelumnya, tambahkan kolom opt-in VZ Mail:
wrangler d1 execute vzdashboard-db --remote --command="ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated INTEGER NOT NULL DEFAULT 0; ALTER TABLE dashboard_profiles ADD COLUMN vz_mail_activated_at TEXT DEFAULT NULL;"

# 3. Buat KV Namespace untuk sesi OIDC PKCE & rate limit
wrangler kv namespace create DASHBOARD_KV

# 4. Buat bucket R2 untuk avatar pengguna
wrangler r2 bucket create vzaccounts-avatars
```

Salin kedua `database_id` (`DASHBOARD_DB` dan `BILLING_DB`) serta KV `id` hasil perintah di atas ke file `/wrangler.toml`.

### B. Secrets Wajib di Cloudflare Workers (`vzdashboard`)

```bash
# Secret bersama antar Worker VZ untuk Service Binding internal (/internal/v1/*)
wrangler secret put INTERNAL_RPC_SECRET

# Signing secret untuk session cookie myaccount.vz.gay (minimal 32 byte acak hex/base64)
wrangler secret put SESSION_SECRET
```

> **Penting:** Nilai `INTERNAL_RPC_SECRET` harus sama persis di `vzaccounts`, `vzdashboard`, dan setiap Worker layanan VZ yang Anda hubungkan via Service Binding.

### C. Registrasi Klien OIDC di `accounts.vz.gay`

Tambahkan `myaccount.vz.gay` sebagai klien OIDC resmi di `vzaccounts`:
- **Client ID:** `vzmyaccount`
- **Redirect URI:** `https://myaccount.vz.gay/auth/callback`
- **Post-Logout Redirect URI:** `https://myaccount.vz.gay/`
- **Allowed Scopes:** `openid profile email vz.security`
- **PKCE:** Wajib (`S256`)

### D. Mengaktifkan Service Bindings Layanan VZ di `/wrangler.toml`

Di `/wrangler.toml`, binding **`VZACCOUNTS` (`vzaccounts`)** sudah aktif secara default. Binding **`VZMAIL` (`vzmail`)** sengaja di-comment (opsional, selaras dengan `vzaccounts`) agar proses deploy tidak gagal sebelum repo `vzmail` selesai dimigrasi. Setelah `vzmail` atau masing-masing Worker layanan lain dideploy dengan endpoint `GET /internal/v1/user-summary?serviceId=<id>&domain=<domain>`, cukup **uncomment** blok `[[services]]` di `/wrangler.toml` sesuai nama Worker aslinya:

| Binding di `vzdashboard` | Nama Worker Cloudflare | Kartu Subdomain yang Dilayani |
|---|---|---|
| `VZACCOUNTS` | `vzaccounts` | `accounts.vz.gay` |
| `VZMAIL` *(opsional)* | `vzmail` | `mail` (`mail.vz.gay`), `links` (`links.vz.gay`, `imy.li`) |
| `VZDESK` | `vzdesk` | `desk` (`desk.vz.gay`, `docs/sheets/forms.vz.gay`) |
| `VZRTC` | `vzrtc` | `realtime-comm-group` (`rtc/talk/room/cast.vz.gay`) |
| `VZFILES` | `vzfiles` | `files` (`files.vz.gay`) |
| `VZCONVERT` | `vzconvert` | `convert` (`convert.vz.gay`) |
| `VZBUILDER` | `vzbuilder` | `builder` (`builder.vz.gay`), `go-blog` (`go-blog.vz.gay`), `business` (`business.vz.gay`) |
| `VZLIBRARY` | `vzlibrary` | `library`, `books`, `comic`, `manga`, `science-knowledge` (`library/books/comic/manga/science.vz.gay`) |
| `VZJOURNAL` | `vzjournal` | `journal` (`journal.vz.gay`, `jurnal.vz.gay`) |
| `VZCULTURE` | `vzculture` | `culture` (`culture.vz.gay`) |
| `VZGREEN` | `vzgreen` | `green` (`green.vz.gay`) |
| `VZFITHEALTH` | `vzfithealth` | `fit` (`fit.vz.gay`), `health` (`health.vz.gay`) |
| `VZTOUR` | `vztour` | `tour` (`tour.vz.gay`) |
| `VZGAMES` | `vzgames` | `games` (`games.vz.gay`) |
| `VZAPP` | `vzapp` *(Pages `vzapp.pages.dev` / Worker `vzapp`)* | `app` (`app.vz.gay`), `play` (`play.vz.gay`) |
| `VZMENFESS` | `vzmenfess` | `menfess` (`menfess.vz.gay`) |
| `VZFORUM` | `vzforum` | `forum` (`forum.vz.gay`) |
| `VZADS` | `vzads` *(Pages `vzads.pages.dev` / Worker `vzads`)* | `ads` (`ads.vz.gay`) |
| `VZCODEPLACE` | `vzcodeplace` | `codeplace` (`codeplace.vz.gay`) |
| `VZSUPPORT` | `vzsupport` | `support` (`support.vz.gay`) |
| `VZNURDB` | `nurdb` | `nurdb` (`nurdb.vz.gay`) |
| `VZPROFILE` | `vzprofile` | `profile` (`profile.vz.gay`) |
| `VZPAY` | `vzpay` | `pay` (`pay.vz.gay`), `unify` (`unify.vz.gay`) |
| `VZPLATFORM` | `vzplatform` | `platform` (`platform.vz.gay`), `dev` (`dev.vz.gay`) |

> **Catatan Penting dari Cloudflare Dashboard Anda (`Workers & Pages`):**
> 1. **Nama `service` pada `[[services]]` wajib persis sama dengan nama di Cloudflare Dashboard** (contoh: `vzcodeplace` dan `vzapp`, bukan `vz-codeplace` atau `vz-app-play-hub` yang tertulis di `wrangler.toml` lama repo tersebut).
> 2. **Cloudflare Pages (`*.pages.dev`) vs. Cloudflare Workers:** Di daftar Cloudflare Dashboard Anda, `vz-gay` (`vz-gay.pages.dev`), `vzfiles` (`vzfiles.pages.dev`), `searchgay` (`searchgay.pages.dev`), `vzads` (`vzads.pages.dev`), dan `vzapp` (`vzapp.pages.dev`) saat ini berjenis **Cloudflare Pages**. Karena Cloudflare tidak mengizinkan `[[services]]` Service Binding dari Worker menuju proyek Pages (`*.pages.dev`), untuk `vzfiles`, `vzads`, dan `vzapp` yang tetap berada di Cloudflare Pages Anda cukup mengaktifkan **Direct Read-Only D1 Binding (`SVC_*_DB`)** di bagian 6 `/wrangler.toml` (atau jika suatu saat dipindahkan menjadi Cloudflare Worker, barulah uncomment `[[services]]`).

---

## 3. Kontrak Standar Read-Only Endpoint `GET /internal/v1/user-summary`

Setiap Worker layanan VZ cukup menambahkan satu endpoint internal ini agar langsung tampil hidup dengan angka aktivitas personal di `myaccount.vz.gay`:

- **Query Parameters dari `vzdashboard`:**
  - `serviceId`: ID kartu spesifik di katalog 64 layanan (misalnya `mail` vs `links` untuk `vzmail`; `builder` vs `go-blog` vs `business` untuk `vzbuilder`; `library` vs `books` vs `comic` vs `manga` vs `science-knowledge` untuk `vzlibrary`; `fit` vs `health` untuk `vzfithealth`; `app` vs `play` untuk `vzapp`).
  - `domain`: domain kartu yang sedang diminta (mis. `books.vz.gay`, `links.vz.gay`).
- **Request Headers dari `vzdashboard`:**
  - `X-VZ-Internal-Secret`: cocok dengan `env.INTERNAL_RPC_SECRET` (bandingkan secara constant-time)
  - `X-VZ-User-Sub`: ID utama akun dari `accounts.vz.gay`
  - `X-VZ-Legacy-Sub`: ID Auth0 lama (opsional, bisa kosong)
  - `X-VZ-User-Email`: email utama pengguna
  - `X-VZ-Mail`: alamat `@vz.gay` pengguna
- **Response JSON (`200 OK`, strictly read-only):**
```json
{
  "serviceId": "books",
  "hasActivity": true,
  "summaryId": "9 buku tersimpan di rak pribadi Anda",
  "summaryEn": "9 saved books in your personal shelf",
  "highlights": [
    { "labelId": "Buku disimpan", "labelEn": "Saved books", "value": "9" },
    { "labelId": "Sedang dibaca", "labelEn": "Currently reading", "value": "2" }
  ],
  "lastActivityAt": "2026-12-08T10:20:00.000Z"
}
```

---

## 4. Fondasi Plug-and-Play untuk `profile.vz.gay`, `pay.vz.gay`, `platform.vz.gay`, dan `dev.vz.gay`

`vzdashboard` sudah menyediakan endpoint siap pakai:
1. **`GET /internal/v1/profile/public?handle=<handle>`** — dikonsumsi `profile.vz.gay` via Service Binding ke `vzdashboard` untuk merender profil publik SSR sesuai flag privasi (`isPublic`, `showEmail`, `showBio`, `showLinks`, `showServices`).
2. **`GET /internal/v1/billing/profile`** — dikonsumsi `pay.vz.gay` via Service Binding ke `vzdashboard` untuk membaca profil penagihan (`fullName`, alamat, `paperlessReceiptDefault`, `autoRenewDefault`) tanpa duplikasi data.
3. **`GET /api/v1/platform/catalog`** — endpoint publik ber-cache (`Cache-Control: public, max-age=300`) yang mengekspor katalog lengkap **64 layanan VZ** (`totalServices: 64`, `liveServices: 37`, `upcomingServices: 27`), klasifikasi `accountScope`, daftar `liveChildren`, daftar scope OAuth 2.0/OIDC resmi, dan metadata discovery untuk `platform.vz.gay` serta `dev.vz.gay` (Developer Console & OAuth App Management).

---

## 5. Daftar Prompt Migrasi 1-per-1 (Siap Copy-Paste)

Setiap file di folder ini berisi prompt siap tempel (untuk Google AI Studio, Antigravity IDE, atau GitHub Copilot di VS Code) guna memigrasikan satu repo sekaligus menghubungkannya ke `accounts.vz.gay` dan `myaccount.vz.gay`:

- `01-vz-gay.md` — Portal utama `vz.gay`
- `02-vzmail.md` — `vzmail` (`mail.vz.gay`, `links.vz.gay`, `imy.li`)
- `03-vzdesk.md` — `vzdesk` (`desk/docs/sheets/forms.vz.gay`)
- `04-vzrtc.md` — `vzrtc` (`rtc/talk/room/cast.vz.gay`)
- `05-vzfiles.md` — `vzfiles` (`files.vz.gay`)
- `06-vzconvert.md` — `vzconvert` (`convert.vz.gay`)
- `07-vzbuilder.md` — `vzbuilder` (`builder/business/go-blog.vz.gay`)
- `08-vzlibrary.md` — `vzlibrary` (`library/books/comic/manga/science.vz.gay`)
- `09-vzjournal.md` — `vzjournal` (`journal.vz.gay` / `jurnal.vz.gay`)
- `10-vzfithealth.md` — `vzfithealth` (`fit.vz.gay`, `health.vz.gay`)
- `11-vzculture.md` — `vzculture` (`culture.vz.gay`)
- `12-vztour.md` — `vztour` (`tour.vz.gay`)
- `13-vzgreen.md` — `vzgreen` (`green.vz.gay`)
- `14-vzgames.md` — `vzgames` (`games.vz.gay`)
- `15-vzapp.md` — `vzapp` (`app.vz.gay`, `play.vz.gay`)
- `16-vzmenfess.md` — `vzmenfess` (`menfess.vz.gay`)
- `17-vzforum-flarum.md` — `vzforum` & `flarum-serverless` (`forum.vz.gay`)
- `18-vzads.md` — `vzads` (`ads.vz.gay`)
- `19-vzcodeplace.md` — `vzcodeplace` (`codeplace.vz.gay`)
- `20-vzai-search-support-microfeed.md` — `vzai-landingpage`, `search-engine`, `vzsupport`, `microfeed`
- `21-wonderplace.md` — `wonderplace` (Non-Cloudflare External Hosting + helper `.php.txt`)
- `22-vzprofile-vzpay-vzplatform-plug-and-play.md` — Master Prompt baru untuk `profile.vz.gay`, `pay.vz.gay`, `platform.vz.gay`, dan `dev.vz.gay`
