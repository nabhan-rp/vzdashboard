# Master Prompt Plug-and-Play — `profile.vz.gay`, `pay.vz.gay`, & `platform.vz.gay` / `dev.vz.gay`

Backend `vzdashboard` (`myaccount.vz.gay`) sudah dipersiapkan secara **plug-and-play** untuk ketiga proyek ekosistem berikutnya berikut ini. Salin blok prompt yang sesuai untuk langsung membangun tiap proyek di Google AI Studio, Antigravity IDE, atau GitHub Copilot.

---

## 1. Master Prompt `vzprofile` (`profile.vz.gay` — Profil Publik SSR)

```text
Bangun proyek vzprofile untuk domain https://profile.vz.gay menggunakan Next.js 15 (@opennextjs/cloudflare) dengan sistem desain seragam bersama accounts.vz.gay dan myaccount.vz.gay (kartu bersih ala Google, dukungan Light & Dark Mode, bilingual Indonesia/English).

INTEGRASI PLUG-AND-PLAY DENGAN vzdashboard (myaccount.vz.gay):
1. Tambahkan Cloudflare Service Binding ke Worker vzdashboard di wrangler.toml:
   [[services]]
   binding = "VZDASHBOARD"
   service = "vzdashboard"
2. Saat pengunjung membuka https://profile.vz.gay/@<slug> atau https://profile.vz.gay/<slug>:
   - Lakukan panggilan SSR read-only melalui Service Binding VZDASHBOARD ke:
     GET https://vzdashboard.internal/internal/v1/profile/public?slug=<slug>
     dengan header X-VZ-Internal-Secret: env.INTERNAL_RPC_SECRET.
   - Render hanya field yang diizinkan oleh pengaturan privasi pengguna (isPublic, showBio, showPronouns, showLocation, showWebsite, showEmail, showSocials, showVerifiedBadges).
   - Hormati flag searchEngineIndexed (tambahkan <meta name="robots" content="noindex, nofollow" /> jika false).
   - Jika slug masuk daftar tombstone (410 Gone) atau profil privat (404), tampilkan halaman ramah pengguna tanpa membocorkan data pribadi.
3. Sediakan tombol "Edit profil di Akun VZ" yang mengarah ke https://myaccount.vz.gay/?section=privacy.
4. Jaga 100% UI publik bebas dari istilah teknis Cloudflare/D1/R2/Service Binding/Next.js.
```

---

## 2. Master Prompt `vzpay` (`pay.vz.gay` — Pembayaran, Langganan & Penagihan VZ)

```text
Bangun proyek vzpay untuk domain https://pay.vz.gay menggunakan React 19 + Vite + Cloudflare Workers (D1 khusus transaksi vz_pay_db + KV) dengan tema desain seragam bersama myaccount.vz.gay (Light & Dark Mode, Indonesia/English).

INTEGRASI PLUG-AND-PLAY DENGAN accounts.vz.gay & vzdashboard (myaccount.vz.gay):
1. Autentikasi pengguna memakai OIDC Authorization Code + PKCE (S256) ke https://accounts.vz.gay (tanpa Auth0, tanpa WHMCS, tanpa modul WHOIS domain registrar).
2. Tambahkan Service Binding ke vzdashboard (VZDASHBOARD) di wrangler.toml:
   - Baca profil alamat penagihan, nomor telepon, paperlessReceiptDefault, dan autoRenewDefault milik user dari vzdashboard secara read-only agar pengguna tidak perlu mengisi alamat penagihan dua kali.
   - Tautkan tombol "Ubah alamat penagihan" langsung ke https://myaccount.vz.gay/?section=personal.
3. Sediakan endpoint internal read-only GET /internal/v1/user-summary (terlindungi X-VZ-Internal-Secret) agar saldo/langganan aktif & faktur terbaru user otomatis tampil di kartu layanan VZ Pay pada portal myaccount.vz.gay.
4. Pastikan validasi webhook pembayaran menggunakan verifikasi tanda tangan kriptografi (HMAC constant-time), idempotency key pada tabel transaksi, dan nol jargon teknis di UI publik.
```

---

## 3. Master Prompt `vzplatform` & `vzdevs` (`platform.vz.gay` & `dev.vz.gay`)

```text
Bangun portal pengembang & API VZ untuk domain https://platform.vz.gay (Dokumentasi API, Katalog Layanan, Status SDK) dan https://dev.vz.gay (Developer Console: pendaftaran aplikasi OAuth 2.0/OIDC, manajemen Client ID & Redirect URI, API Keys, dan webhook).

INTEGRASI PLUG-AND-PLAY DENGAN BACKEND YANG SUDAH ADA DI vzdashboard & vzaccounts:
1. Konsumsi endpoint discovery publik yang sudah aktif di vzdashboard:
   GET https://myaccount.vz.gay/api/v1/platform/catalog
   (mengembalikan daftar lengkap 26 layanan ekosistem VZ beserta kategori, domain, dan daftar scope OAuth/OIDC resmi).
2. Autentikasi Developer memakai OIDC PKCE (S256) ke https://accounts.vz.gay.
3. Hubungkan Developer Console (dev.vz.gay) ke Worker vzaccounts via Service Binding (VZACCOUNTS + X-VZ-Internal-Secret) untuk mendaftarkan/mengelola OAuth client (Client ID, Redirect URIs, PKCE enforcement, secret rotation — simpan secret hanya dalam bentuk hash di D1 dan tampilkan plaintext sekali saja saat dibuat).
4. Sediakan juga halaman integrasi "Sign in with VZ" siap salin (React, Next.js, Cloudflare Workers, Vanilla JS, dan contoh PHP bernama vz_oidc_helper.php.txt) serta tombol "Kembali ke Akun VZ" menuju https://myaccount.vz.gay.
```
