# Prompt Migrasi — `vzgreen` (VZ Green — Ekologi & Pelestarian Alam)

- **Repo:** `github.com/nabhan-rp/vzgreen`
- **Cloudflare Worker:** `vzgreen`
- **Stack:** React 19 + Vite + D1 (`vz_green_db` / `GREEN_DB`: `carbon_logs`, `conservation_pledges`, `green_actions`, `community_profiles`)
- **Domain:** `green.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzgreen (Worker: vzgreen, D1: vz_green_db / GREEN_DB, tabel: carbon_logs, conservation_pledges, green_actions, community_profiles, React 19 + Vite) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan hubungkan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay.
   - Verifikasi Bearer token di Worker menggunakan JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Terapkan dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) di tabel carbon_logs, conservation_pledges, green_actions, dan community_profiles agar riwayat jejak karbon & ikrar konservasi lama pengguna tetap aman.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke GREEN_DB (SELECT berparameter WHERE milik user):
     * COUNT(*) dari green_actions milik user
     * COUNT(*) dari conservation_pledges milik user
     * COUNT(*) dari carbon_logs milik user & MAX timestamp terakhir
   - Kembalikan JSON:
     {
       "serviceId": "vzgreen",
       "status": "active",
       "headline": "<contoh: 7 aksi hijau & 3 ikrar konservasi>",
       "itemCount": <total aksi + ikrar + log karbon>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Aksi hijau", "value": "<angka>" },
         { "label": "Ikrar konservasi", "value": "<angka>" },
         { "label": "Catatan karbon", "value": "<angka>" }
       ]
     }

3. Arahkan tombol profil di header green.vz.gay ke https://myaccount.vz.gay dan bersihkan semua jargon teknis dari UI publik.
```
