# Prompt Migrasi — `vzcodeplace` (VZ Codeplace — Direktori & Proyek Kode)

- **Repo:** `github.com/nabhan-rp/vzcodeplace`
- **Cloudflare Worker:** `vzcodeplace` (di `wrangler.toml` repo lama tertulis `name = "vz-codeplace"`, sedangkan nama Worker aktif di Cloudflare Dashboard adalah `vzcodeplace`)
- **Stack:** React 19 + Vite + D1 (`vz_codeplace_db`: `codeplace_submissions` dengan `contact_email`)
- **Domain:** `codeplace.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzcodeplace (Worker di Cloudflare Dashboard: vzcodeplace — ubah juga `name = "vzcodeplace"` di wrangler.toml agar sinkron; D1: vz_codeplace_db, tabel: codeplace_submissions dengan contact_email, React 19 + Vite, domain: codeplace.vz.gay) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan tambahkan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay.
   - Validasi token di Worker via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Pertahankan kepemilikan entri lama di codeplace_submissions melalui pencocokan lower(contact_email) IN (primaryEmail, vzMail) dan kolom opsional owner_sub.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary?serviceId=codeplace&domain=codeplace.vz.gay
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke vz_codeplace_db (SELECT berparameter WHERE lower(contact_email) IN (?, ?) — nol mutasi):
     * Hitung total proyek/submission milik user & status publikasi terakhir.
     * Catatan: 6 aplikasi showcase/mitra aktif (WiyataxLMS, OmniPost AI, SkripX, LoveLogic AI, Mari Menulis, Republik Jomokerto) sudah ditampilkan sebagai kartu Showcase & Mitra tersendiri di myaccount.vz.gay.
   - Kembalikan JSON:
     {
       "serviceId": "codeplace",
       "hasActivity": true,
       "summaryId": "<contoh: 4 proyek terbit di VZ Codeplace>",
       "summaryEn": "<example: 4 projects published on VZ Codeplace>",
       "highlights": [
         { "labelId": "Proyek dikirim", "labelEn": "Submitted projects", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp terbaru atau null>"
     }

3. Tautkan tombol profil di header codeplace.vz.gay ke https://myaccount.vz.gay dan bersihkan teks UI publik dari istilah teknis Cloudflare/D1/Auth0.
```
