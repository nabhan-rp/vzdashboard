# Prompt Migrasi — `vzjournal` (VZ Journal / OJS Hybrid Serverless)

- **Repo:** `github.com/nabhan-rp/vzjournal`
- **Cloudflare Worker:** `vzjournal`
- **Stack:** `vinext` Portal + Cloudflare Containers (`OjsContainer` FrankenPHP OJS 3.6) + Hyperdrive MySQL + D1 + R2
- **Domain:** `journal.vz.gay`, `jurnal.vz.gay`, `ojs.journal.vz.gay`, `ojs.jurnal.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzjournal (Worker: vzjournal, vinext portal + OjsContainer FrankenPHP OJS 3.6 + Hyperdrive MySQL + D1 + R2) agar portal utamanya memakai OIDC PKCE Akun VZ (accounts.vz.gay) dan mengekspor ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Portal vinext (journal.vz.gay & jurnal.vz.gay):
   - Hubungkan login portal ke OIDC PKCE (S256) https://accounts.vz.gay.
   - Cocokkan email utama / alamat @vz.gay / ORCID pengguna terhadap akun penulis atau reviewer di katalog jurnal (read-only lookup) tanpa mengubah inti database OJS MySQL secara langsung dari sisi portal.
   - Jika perlu helper PHP untuk plugin SSO OJS 3.6, simpan file contohnya dengan ekstensi .php.txt (misalnya ojs_vz_oidc_bridge.php.txt) agar aman di repo Cloudflare.

2. Tambah Endpoint Internal Read-Only di Worker vzjournal:
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query STRICTLY READ-ONLY ke D1 portal (atau read-only cache submission milik email user — jangan pernah menjalankan query tulis ke Hyperdrive MySQL maupun D1).
   - Kembalikan JSON:
     {
       "serviceId": "vzjournal",
       "status": "active",
       "headline": "<contoh: 2 naskah ilmiah & ulasan aktif>",
       "itemCount": <jumlah naskah/bookmark>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Naskah & artikel", "value": "<angka>" },
         { "label": "Portal", "value": "journal.vz.gay" }
       ]
     }

3. Tautkan tombol "Akun VZ" di portal jurnal ke https://myaccount.vz.gay dan pastikan antarmuka publik bebas jargon teknis Cloudflare/Hyperdrive/Container/FrankenPHP.
```
