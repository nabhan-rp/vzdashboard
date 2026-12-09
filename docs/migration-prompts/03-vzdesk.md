# Prompt Migrasi — `vzdesk` (VZ Desk Office Suite)

- **Repo:** `github.com/nabhan-rp/vzdesk`
- **Cloudflare Worker:** `vzdesk`
- **Stack:** React 19 + Vite + PWA + D1 (`documents`, `document_acl_emails`, `document_publications`, `form_responses`)
- **Domain:** `desk.vz.gay`, `docs/sheets/presentations/forms/diary/press/flowcharts/data/cite/anf/view/pub.vz.gay`

---

## Prompt Siap Copy-Paste (Google AI Studio / Antigravity IDE / Copilot)

```text
Migrasi proyek vzdesk (Worker: vzdesk, React 19 + Vite + PWA, 18 subdomain office suite) dari @auth0/auth0-react ke OIDC PKCE Akun VZ (accounts.vz.gay) dan sediakan ringkasan read-only ke myaccount.vz.gay.

TUGAS WAJIB:
1. Ganti @auth0/auth0-react menjadi OIDC PKCE (S256) dengan issuer https://accounts.vz.gay:
   - Pastikan callback login bekerja mulus di domain utama desk.vz.gay maupun seluruh subdomain (docs, sheets, presentations, forms, diary, press, flowcharts, data, cite, anf, view, pub).
   - Di backend Worker, verifikasi token terhadap JWKS https://accounts.vz.gay/.well-known/jwks.json (atau Service Binding VZACCOUNTS).

2. Pertahankan Kompatibilitas Data Lama (Dual-Identity Ownership):
   - Tabel documents memakai owner_sub dan owner_email, sementara document_acl_emails memakai email.
   - Pastikan pengecekan izin baca/tulis dokumen mencocokkan owner_sub IN (vzSub, legacyAuth0Sub) ATAU lower(owner_email) IN (primaryEmail, vzMail), sehingga seluruh dokumen lama pengguna tetap dapat diakses setelah pindah dari Auth0.

3. Tambah Endpoint Internal Read-Only untuk Service Binding dari vzdashboard (myaccount.vz.gay):
   - Route: GET /internal/v1/user-summary
   - Verifikasi header X-VZ-Internal-Secret secara constant-time terhadap env.INTERNAL_RPC_SECRET.
   - Baca header X-VZ-User-Sub, X-VZ-Legacy-Sub, X-VZ-User-Email, X-VZ-Mail.
   - Jalankan query D1 STRICTLY READ-ONLY (SELECT berparameter WHERE milik user):
     * COUNT(*) dan MAX(updated_at) dari tabel documents milik user
     * COUNT(*) dari document_publications milik dokumen user
     * COUNT(*) dokumen yang dibagikan ke user melalui document_acl_emails
   - Kembalikan JSON standar:
     {
       "serviceId": "vzdesk",
       "status": "active",
       "headline": "<contoh: 14 dokumen & 3 publikasi aktif>",
       "itemCount": <jumlah dokumen>,
       "lastActivityAt": "<MAX updated_at ISO atau null>",
       "highlights": [
         { "label": "Dokumen saya", "value": "<angka>" },
         { "label": "Dibagikan ke saya", "value": "<angka>" },
         { "label": "Dipublikasikan", "value": "<angka>" }
       ]
     }

4. Tautkan menu profil/avatar di VZ Desk ke https://myaccount.vz.gay tanpa menampilkan teks teknis (Cloudflare/Auth0/OIDC/D1) di antarmuka pengguna.
```
