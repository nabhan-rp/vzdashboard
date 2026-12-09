# Prompt Migrasi — `vzlibrary` (VZ Library, Books, Comic, Manga & Science)

- **Repo:** `github.com/nabhan-rp/vzlibrary`
- **Cloudflare Worker:** `vzlibrary`
- **Stack:** Next.js 15 (`@opennextjs/cloudflare`) + 5-DB D1 cluster (`LIBRARY_DB`, `DB_BOOKS`, `DB_COMIC`, `DB_MANGA`, `DB_SCIENCE`, tabel `library_bookmarks` dengan `user_id`)
- **Domain:** `library.vz.gay`, `books.vz.gay`, `comic.vz.gay`, `manga.vz.gay`, `science.vz.gay`, `knowledge.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzlibrary (Worker: vzlibrary, Next.js 15 + @opennextjs/cloudflare, 5-DB D1 cluster: LIBRARY_DB, DB_BOOKS, DB_COMIC, DB_MANGA, DB_SCIENCE) dari autentikasi lama ke OIDC PKCE Akun VZ (accounts.vz.gay) dan tambahkan endpoint ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Integrasikan OIDC Authorization Code + PKCE (S256) dengan issuer https://accounts.vz.gay untuk keenam subdomain (library, books, comic, manga, science, knowledge.vz.gay).
   - Validasi sesi/token di API route menggunakan JWKS https://accounts.vz.gay/.well-known/jwks.json atau Service Binding VZACCOUNTS.
   - Di tabel library_bookmarks (kolom user_id), dukung dual-identity lookup (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar daftar bacaan/bookmark lama pengguna tetap muncul.

2. Tambah Route Handler Internal Read-Only (app/internal/v1/user-summary/route.ts):
   - Route: GET /internal/v1/user-summary?serviceId=<library|books|comic|manga|science-knowledge>&domain=<domain>
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId.
   - Jalankan query STRICTLY READ-ONLY (SELECT berparameter WHERE user_id IN (...)) sesuai subdomain kartu:
     * "books" -> filter koleksi buku di DB_BOOKS / LIBRARY_DB
     * "comic" -> filter koleksi komik di DB_COMIC / LIBRARY_DB
     * "manga" -> filter koleksi manga di DB_MANGA / LIBRARY_DB
     * "science-knowledge" -> filter artikel sains di DB_SCIENCE / LIBRARY_DB
     * "library" (default) -> ringkasan agregat seluruh library_bookmarks milik user
   - Kembalikan JSON:
     {
       "serviceId": "<library|books|comic|manga|science-knowledge>",
       "hasActivity": true,
       "summaryId": "<contoh untuk books: 9 buku tersimpan di rak pribadi>",
       "summaryEn": "<example for books: 9 books saved on your shelf>",
       "highlights": [
         { "labelId": "Koleksi tersimpan", "labelEn": "Saved items", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp terbaru atau null>"
     }

3. Pastikan menu profil di semua subdomain VZ Library mengarah ke https://myaccount.vz.gay tanpa jargon teknis Cloudflare/D1/OIDC di UI publik.
```
