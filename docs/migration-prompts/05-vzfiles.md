# Prompt Migrasi — `vzfiles` (VZ Files Temporary File Sharing)

- **Repo:** `github.com/nabhan-rp/vzfiles`
- **Cloudflare Worker:** `vzfiles`
- **Stack:** React 19 + Vite + D1 (`vzfiles_db`, tabel `user_vaults` dengan PK `sub`)
- **Domain:** `files.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzfiles (Worker: vzfiles, D1: vzfiles_db, tabel user_vaults, React 19 + Vite) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti @auth0/auth0-react dengan OIDC PKCE (S256) ke issuer https://accounts.vz.gay.
   - Verifikasi Bearer token di Worker menggunakan JWKS https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding VZACCOUNTS).

2. Kompatibilitas Vault Lama (Dual-Identity Lookup):
   - Tabel user_vaults menggunakan kolom sub sebagai primary key (sebelumnya berisi Auth0 sub).
   - Saat user login dengan Akun VZ baru, cek user_vaults berdasarkan sub baru DAN legacy_auth0_sub (atau email jika tersedia) agar brankas/tautan file yang masih aktif milik user tetap dapat diakses.

3. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY (hanya SELECT berparameter WHERE sub IN (?, ?) atau email milik user; JANGAN pernah menulis ke D1 atau R2 di endpoint ini):
     * Hitung file/vault aktif milik user dan total ukuran penyimpanan terpakai (jika tersimpan).
   - Kembalikan JSON:
     {
       "serviceId": "vzfiles",
       "status": "active",
       "headline": "<contoh: 3 berkas sementara aktif>",
       "itemCount": <jumlah berkas/vault aktif>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Berkas aktif", "value": "<angka>" },
         { "label": "Ruang terpakai", "value": "<contoh: 42 MB>" }
       ]
     }

4. Arahkan tombol pengaturan akun ke https://myaccount.vz.gay dan pastikan tidak ada jargon teknis Cloudflare/R2/D1/Auth0 di antarmuka publik.
```
