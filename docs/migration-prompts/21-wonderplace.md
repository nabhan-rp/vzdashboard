# Prompt Migrasi — `wonderplace` (Hosting Eksternal Non-Cloudflare)

- **Repo:** `github.com/nabhan-rp/wonderplace`
- **Lingkungan Hosting:** Hosting HTML/PHP eksternal (MyOwnFreeHost / Xera-style — **BUKAN Cloudflare Workers**)
- **Catatan Arsitektur Penting:**
  - Karena `wonderplace` tidak berjalan di Cloudflare Workers, **tidak ada** Cloudflare Service Binding maupun direct D1 binding dari `vzdashboard` (`myaccount.vz.gay`).
  - Integrasi menggunakan **OIDC Authorization Code + PKCE (S256)** standar melalui HTTPS menuju `https://accounts.vz.gay`.
  - Sesuai aturan proyek, semua file PHP pembantu **WAJIB** ditulis dengan akhiran `.txt` di repositori (contoh: `vz_oidc_callback.php.txt`), lalu diubah namanya menjadi `.php` hanya saat diunggah ke cPanel/hosting eksternal.

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek wonderplace (hosting HTML/PHP eksternal non-Cloudflare) agar menggunakan login Akun VZ (https://accounts.vz.gay) melalui OIDC Authorization Code + PKCE (S256) standar HTTPS, dan tautkan pengaturan profil pengguna ke https://myaccount.vz.gay.

ATURAN WAJIB FILE PHP:
- JANGAN menulis file berekstensi .php secara langsung. Setiap kode PHP baru/revisi WAJIB dibuat dalam format <nama-file>.php.txt (contoh: vz_oidc_login.php.txt, vz_oidc_callback.php.txt, vz_oidc_config.example.php.txt) disertai catatan singkat cara rename menjadi .php saat upload ke hosting eksternal.

TUGAS WAJIB:
1. Siapkan alur OIDC Authorization Code + PKCE (S256) via HTTPS ke https://accounts.vz.gay:
   - vz_oidc_login.php.txt: buat state + code_verifier + code_challenge (S256), simpan di $_SESSION (cookie HttpOnly, Secure, SameSite=Lax), lalu redirect ke https://accounts.vz.gay/oauth2/authorize.
   - vz_oidc_callback.php.txt: validasi state, tukar authorization code ke https://accounts.vz.gay/oauth2/token, panggil https://accounts.vz.gay/oauth2/userinfo, lalu cocokkan email/sub dengan akun pengguna di database hosting secara parameterized query (PDO prepared statements — bebas SQL injection).
   - Jangan pernah hardcode client secret di kode; baca dari file konfigurasi lingkungan di luar public_html (vz_oidc_config.example.php.txt).

2. Karena wonderplace berjalan di luar Cloudflare:
   - Tidak perlu membuat Cloudflare Service Binding.
   - Di halaman dasbor wonderplace, arahkan tombol "Kelola Akun VZ" dan "Profil Penagihan VZ Pay" langsung ke https://myaccount.vz.gay.
   - Pastikan antarmuka publik bersih dari istilah teknis server/OIDC/PHP/Cloudflare.
```
