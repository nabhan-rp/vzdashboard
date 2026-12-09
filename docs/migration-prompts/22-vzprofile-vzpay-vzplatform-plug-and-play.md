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

## 2. Master Prompt `vzpay` (`pay.vz.gay` — Payment Gateway Ekosistem VZ)

```text
Bangun proyek vzpay untuk domain https://pay.vz.gay menggunakan React 19 + Vite + Cloudflare Workers sebagai Payment Gateway & eksekutor pembayaran ekosistem VZ (tema desain seragam dengan myaccount.vz.gay, Light & Dark Mode, Indonesia/English).

ARSITEKTUR DATABASE TERPISAH (KEAMANAN & ISOLASI):
1. D1 Utama Transaksi milik vzpay sendiri (`VZPAY_DB` / `vzpay-db`):
   - Mencatat transaksi inbound & outbound (ledger, invoice, idempotency key, status pembayaran, settlement).
   - Daftar merchants internal/eksternal ekosistem VZ & kategori layanan berbayar.
   - Log permintaan & callback/webhook API gateway pembayaran `tripay.co.id` (validasi signature HMAC constant-time, private key & merchant code hanya di Cloudflare Secrets).
2. Konsumsi Profil Alamat Penagihan Pengguna secara STRICTLY READ-ONLY dari `vzpay-billing-db` (`BILLING_DB`) / Service Binding `VZDASHBOARD`:
   - `pay.vz.gay` TIDAK boleh mengubah `user_billing_profiles` (Single Writer adalah `myaccount.vz.gay`).
   - Bind `vzpay-billing-db` secara read-only (hanya SELECT WHERE owner_sub = ?) atau panggil `GET https://vzdashboard.internal/internal/v1/billing/profile?ownerSub=<sub...>` via Service Binding `VZDASHBOARD` (`X-VZ-Internal-Secret`) saat membuat invoice / meneruskan data pelanggan ke API `tripay.co.id`.
   - Tautkan tombol "Ubah alamat penagihan" langsung ke https://myaccount.vz.gay/?section=personal.

INTEGRASI PLUG-AND-PLAY LAINNYA:
3. Autentikasi pengguna memakai OIDC Authorization Code + PKCE (S256) ke https://accounts.vz.gay (tanpa Auth0, tanpa WHMCS, tanpa modul WHOIS).
4. Sediakan endpoint internal read-only `GET /internal/v1/user-summary?serviceId=pay&domain=pay.vz.gay` (terlindungi X-VZ-Internal-Secret) agar saldo/langganan aktif & faktur terbaru user tampil di kartu VZ Pay pada myaccount.vz.gay.
5. Pastikan nol jargon teknis Cloudflare/D1/Tripay/HMAC di UI publik pengguna.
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
