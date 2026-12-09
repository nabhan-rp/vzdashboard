# Prompt Migrasi — `vzads` (VZ Ads — Iklan & Penerbit)

- **Repo:** `github.com/nabhan-rp/vzads`
- **Cloudflare Worker:** `vzads`
- **Stack:** React 19 + Vite + D1 (`vz_ads_db` / `ADS_DB`: `publisher_sites`, `ad_units`, `campaigns`, `payouts`)
- **Domain:** `ads.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzads (Worker: vzads, D1: vz_ads_db / ADS_DB, tabel: publisher_sites, ad_units, campaigns, payouts, React 19 + Vite, domain: ads.vz.gay) ke Akun VZ (accounts.vz.gay), integrasikan profil pembayaran ke VZ Pay (myaccount.vz.gay / pay.vz.gay), dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti autentikasi lama dengan OIDC PKCE (S256) menuju https://accounts.vz.gay:
   - Validasi token di Worker via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Terapkan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) pada publisher_sites, ad_units, campaigns, dan payouts agar data publisher & pengiklan lama tetap terhubung.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke ADS_DB (SELECT berparameter WHERE milik user):
     * COUNT(*) dari publisher_sites milik user
     * COUNT(*) dari campaigns aktif milik user
     * COUNT(*) dari payouts milik user
   - Kembalikan JSON:
     {
       "serviceId": "vzads",
       "status": "active",
       "headline": "<contoh: 2 situs penerbit & 1 kampanye aktif>",
       "itemCount": <total situs + kampanye>,
       "lastActivityAt": "<ISO timestamp terbaru atau null>",
       "highlights": [
         { "label": "Situs penerbit", "value": "<angka>" },
         { "label": "Kampanye iklan", "value": "<angka>" },
         { "label": "Riwayat pencairan", "value": "<angka>" }
       ]
     }

3. Tautkan menu profil penagihan & pencairan di ads.vz.gay ke https://myaccount.vz.gay (VZ Pay) tanpa istilah teknis Cloudflare/D1/Auth0 di antarmuka publik.
```
