# Prompt Migrasi — `vzrtc` (VZ Talk, VZ Room & VZ Cast)

- **Repo:** `github.com/nabhan-rp/vzrtc`
- **Cloudflare Worker:** `vzrtc`
- **Stack:** React 19 + Vite + Cloudflare Durable Objects (`TALK_SIGNALING`, `ROOM_CONFERENCE`, `CAST_STAGE`)
- **Domain:** `rtc.vz.gay`, `talk.vz.gay`, `room.vz.gay`, `cast.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzrtc (Worker: vzrtc, React 19 + Vite + Durable Objects TALK_SIGNALING, ROOM_CONFERENCE, CAST_STAGE) dari @auth0/auth0-react ke Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only untuk myaccount.vz.gay.

TUGAS WAJIB:
1. Hapus @auth0/auth0-react dan implementasikan OIDC Authorization Code + PKCE (S256) menuju https://accounts.vz.gay:
   - Saat membuka koneksi WebSocket ke Durable Objects (TALK_SIGNALING, ROOM_CONFERENCE, CAST_STAGE), kirim token akses Akun VZ yang terverifikasi di edge Worker sebelum upgrade WebSocket (jangan percaya identitas user yang dikirim mentah dari client).
   - Dukung fallback kecocokan identitas (vzSub, legacyAuth0Sub, email) untuk ruang/kontak yang sudah dibuat sebelumnya.

2. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca identitas user dari header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Kembalikan ringkasan read-only ruang rapat/siaran/kontak terbaru user (dari D1/KV atau state read-only tanpa mengubah state Durable Object):
     {
       "serviceId": "vzrtc",
       "status": "active",
       "headline": "<contoh: Siap untuk VZ Talk, Room & Cast>",
       "itemCount": <jumlah ruang/sesi terbaru user>,
       "lastActivityAt": "<ISO timestamp atau null>",
       "highlights": [
         { "label": "Layanan aktif", "value": "Talk · Room · Cast" },
         { "label": "Ruang tersimpan", "value": "<angka>" }
       ]
     }

3. Arahkan tombol "Kelola Akun VZ" di header rtc/talk/room/cast.vz.gay ke https://myaccount.vz.gay dan bersihkan semua teks UI publik dari istilah teknis server/Auth0/Durable Object.
```
