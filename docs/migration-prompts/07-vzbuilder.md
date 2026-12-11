# Prompt Migrasi — `vzbuilder` (VZ Builder, Business & Go-Blog)

- **Repo:** `github.com/nabhan-rp/vzbuilder`
- **Cloudflare Worker:** `vzbuilder`
- **Stack:** Next.js 15 (`@opennextjs/cloudflare`) + 6 D1 Databases (`BUILDER_DB`/`vzbuilder-db`, `BUILDER_STUDIO_DB`/`vzbuilder-studio-db`, `BUILDER_BLOG_DB`/`vzbuilder-blog-db`, `BUILDER_BUSINESS_DB`/`vzbuilder-business-db`, `BUILDER_MEDIA_DB`/`vzbuilder-media-db`, `BUILDER_MODERATION_DB`/`vzbuilder-moderation-db`)
- **Domain:** `builder.vz.gay`, `business.vz.gay`, `go-blog.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzbuilder (Worker: vzbuilder, Next.js 15 + @opennextjs/cloudflare, domain: builder.vz.gay, business.vz.gay, go-blog.vz.gay) dari @auth0/auth0-spa-js ke Akun VZ (accounts.vz.gay) dan hubungkan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti @auth0/auth0-spa-js dengan klien OIDC PKCE (S256) ke https://accounts.vz.gay:
   - Pastikan redirect login berfungsi di ketiga domain: builder.vz.gay, business.vz.gay, dan go-blog.vz.gay.
   - Verifikasi token di API routes Next.js menggunakan JWKS https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding VZACCOUNTS).

2. Kompatibilitas Data Lama (Dual-Identity Ownership):
   - Tabel sites menggunakan owner_sub & owner_email; media_assets dan blog_posts menggunakan owner_email.
   - Cocokkan kepemilikan situs, aset media, dan artikel terhadap (vzSub, legacyAuth0Sub, primaryEmail, vzMail) agar proyek lama pengguna tetap utuh.

3. Tambah Route Handler Internal Read-Only di Next.js App Router (app/internal/v1/user-summary/route.ts):
   - Method: GET /internal/v1/user-summary?serviceId=<builder|go-blog|business>&domain=<domain>
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET (tolak 401 jika tidak valid).
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail serta query param serviceId.
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user):
     * Jika serviceId === "go-blog": hitung artikel di blog_posts milik user.
     * Jika serviceId === "business": hitung produk/katalog di marketplace_products & situs bisnis milik user.
     * Jika serviceId === "builder" (default): hitung situs di sites & aset di media_assets milik user.
   - Kembalikan JSON:
     {
       "serviceId": "<builder|go-blog|business>",
       "hasActivity": true,
       "summaryId": "<contoh: 3 situs aktif & 18 aset media>",
       "summaryEn": "<example: 3 active sites & 18 media assets>",
       "highlights": [
         { "labelId": "Situs web", "labelEn": "Websites", "value": "<angka>" },
         { "labelId": "Aset media", "labelEn": "Media assets", "value": "<angka>" }
       ],
       "lastActivityAt": "<ISO timestamp terbaru atau null>"
     }

4. Arahkan tombol "Akun VZ" di dashboard builder/business/go-blog ke https://myaccount.vz.gay dan bersihkan antarmuka publik dari jargon teknis server/Auth0/OpenNext.
```
