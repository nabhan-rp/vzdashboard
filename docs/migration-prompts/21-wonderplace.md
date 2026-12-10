# Prompt Migrasi — `wonderplace` (`wonderplace.vz.gay` — cPanel `karya.kreasi.org:2083`)

- **Repo:** `github.com/nabhan-rp/wonderplace`
- **Lingkungan Hosting:** Shared Hosting cPanel **`https://karya.kreasi.org:2083`** (**`jajanserver.com`** — reseller dari **`arenhost.id`**) — **BUKAN Cloudflare Workers**
- **Stack:** PHP + MySQL (WoWonder Social Network di folder `Script/`, menggunakan Hybridauth di `Script/login-with.php` & `Script/assets/libraries/social-login/Provider/Auth0.php`)
- **Catatan Arsitektur Penting:**
  - Karena `wonderplace` berjalan di cPanel (`karya.kreasi.org:2083`), **tidak ada** Cloudflare Workers Service Binding maupun direct D1 binding dari `vzdashboard` (`myaccount.vz.gay`).
  - Integrasi SSO menggunakan adapter Hybridauth yang sudah ada di `Script/login-with.php?provider=Auth0` dengan mengarahkan endpoint OAuth2/OIDC ke **`https://accounts.vz.gay`** (`/oauth/authorize`, `/oauth/token`, `/oauth/userinfo`).
  - Sesuai aturan proyek, semua file PHP yang dibuat atau direvisi di AI Studio / repositori **WAJIB** menggunakan akhiran `.php.txt` (contoh: `Auth0.php.txt`, `login-with.php.txt`), lalu diubah namanya menjadi `.php` saat diunggah ke File Manager cPanel `https://karya.kreasi.org:2083`.

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek wonderplace (WoWonder PHP Social Network di folder Script/, di-host pada cPanel https://karya.kreasi.org:2083 melalui jajanserver.com reseller arenhost.id) dari Auth0 lama agar login menggunakan Akun VZ (https://accounts.vz.gay) dan menautkan manajemen akun ke https://myaccount.vz.gay.

ATURAN WAJIB FILE PHP:
- JANGAN menulis atau menimpa file berekstensi .php secara langsung. Setiap file PHP baru atau hasil revisi WAJIB ditulis dengan ekstensi .php.txt di belakangnya (contoh: `Script/assets/libraries/social-login/Provider/Auth0.php.txt` dan `Script/login-with.php.txt`), disertai petunjuk singkat untuk me-rename `.php.txt` menjadi `.php` saat diunggah ke cPanel `https://karya.kreasi.org:2083`.

TUGAS WAJIB:
1. Perbarui adapter Hybridauth untuk Akun VZ (`Script/assets/libraries/social-login/Provider/Auth0.php.txt`):
   - Saat `$domain` bernilai `accounts.vz.gay` (atau default jika kosong), set endpoint OIDC ke:
     * `$this->apiBaseUrl     = 'https://' . $domain . '/';`
     * `$this->authorizeUrl   = 'https://' . $domain . '/oauth/authorize';`
     * `$this->accessTokenUrl = 'https://' . $domain . '/oauth/token';`
   - Pada `getUserProfile()`, panggil `$this->apiRequest('oauth/userinfo')` (dengan fallback ke `'userinfo'`) dan petakan klaim `sub`, `name` / `preferred_username`, `given_name`, `family_name`, `picture`, `email`, `email_verified`, serta simpan klaim tambahan `username` dan `vz_mail` (`username@imy.li`).

2. Perbarui `Script/login-with.php.txt` (bagian `$provider == 'Auth0'`):
   - Pertahankan akun pengguna WoWonder lama tanpa kehilangan data postingan/teman:
     * Cek keberadaan user berdasarkan email utama (`Wo_EmailExists($user_email)`).
     * Jika belum ketemu dan klaim `vz_mail` tersedia, cek juga `Wo_EmailExists($vz_mail)` atau kecocokan username (`preferred_username`) sebelum membuat user baru.
   - Saat membuat user baru dari login Akun VZ, gunakan username dari klaim `username` / `preferred_username` Akun VZ (jika belum dipakai di tabel WoWonder) agar selaras dengan handle `@username` ekosistem VZ.

3. Integrasi Navigasi Ekosistem VZ:
   - Tambahkan tautan "Kelola Akun VZ" menuju `https://myaccount.vz.gay` pada menu dropdown profil pengguna (tema Wondertag) dan halaman pengaturan akun.
   - Pastikan seluruh teks antarmuka publik bersih dari istilah teknis server/Auth0/Hybridauth/cPanel.
```
