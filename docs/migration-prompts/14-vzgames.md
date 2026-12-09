# Prompt Migrasi — `vzgames` (VZ Games Portal)

- **Repo:** `github.com/nabhan-rp/vzgames`
- **Cloudflare Worker:** `vzgames`
- **Stack:** React 19 + Vite + D1 (`vz_games_db` / `GAMES_DB`: `games` dengan `author_id`/`author_email`, `game_scores` dengan `player_sub`, `user_favorites`, `user_play_history`)
- **Domain:** `games.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzgames (Worker: vzgames, D1: vz_games_db / GAMES_DB, tabel: games, game_scores, user_favorites, user_play_history, React 19 + Vite) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan tambahkan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan ganti dengan OIDC PKCE (S256) menuju https://accounts.vz.gay.
   - Verifikasi token di Worker via JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Terapkan dual-identity lookup pada games (author_id / author_email), game_scores (player_sub), user_favorites, dan user_play_history menggunakan (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar skor, favorit, dan game buatan pengguna lama tidak hilang.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY ke GAMES_DB (SELECT berparameter WHERE milik user):
     * COUNT(*) dari game_scores milik user
     * COUNT(*) dari user_favorites milik user
     * COUNT(*) dari games yang dibuat user (author_id/author_email)
     * MAX timestamp dari user_play_history milik user
   - Kembalikan JSON:
     {
       "serviceId": "vzgames",
       "status": "active",
       "headline": "<contoh: 12 skor tersimpan & 5 game favorit>",
       "itemCount": <total skor + favorit + game buatan>,
       "lastActivityAt": "<ISO timestamp terakhir atau null>",
       "highlights": [
         { "label": "Skor tercatat", "value": "<angka>" },
         { "label": "Game favorit", "value": "<angka>" },
         { "label": "Game buatan", "value": "<angka>" }
       ]
     }

3. Arahkan tombol profil di header games.vz.gay ke https://myaccount.vz.gay tanpa menampilkan istilah teknis Cloudflare/D1/Auth0 di UI publik.
```
