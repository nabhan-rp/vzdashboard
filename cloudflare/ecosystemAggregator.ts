// Read-Only Cross-Service Aggregator for VZ Account Dashboard (`vzdashboard`)
//
// Security Guarantees:
// 1. ZERO writes to any external VZ service database (enforced by `assertReadOnlyUserSelectSql`).
// 2. Every query is strictly scoped to the authenticated user's own identity keys
//    (`vzSub`, `legacyAuth0Sub`, `primaryEmail`, `vzMail`) via parameterized bindings.
// 3. Supports Parent-Worker Multiplexing: 1 Cloudflare Worker Service Binding can serve
//    multiple subdomain cards (e.g. `vzmail` -> `mail` & `links`; `vzbuilder` -> `builder`,
//    `go-blog` & `business`; `vzlibrary` -> `library`, `books`, `comic`, `manga` &
//    `science-knowledge`; `vzfithealth` -> `fit` & `health`; `vzapp` -> `app` & `play`)
//    by forwarding `?serviceId=<id>&domain=<domain>` to `GET /internal/v1/user-summary`.
// 4. Public-only services (e.g. `blog.vz.gay`, `search.vz.gay`), showcase apps, and
//    external non-Cloudflare hosting (`wonderplace`) are never queried via D1/RPC.

import type { CfD1Database, CfFetcher } from './cf-types.d.ts';
import {
  assertReadOnlyUserSelectSql,
  buildUserIdentityCandidates,
  getEcosystemCatalogStats,
  isServiceLiveAvailable,
  VZ_ECOSYSTEM_SERVICES,
  type ServiceWorkerGroup,
} from '../src/lib/dashboardCore.ts';

export interface ServiceUserHighlight {
  labelId: string;
  labelEn: string;
  value: string;
}

export interface ServiceUserSnapshot {
  serviceId: string;
  connected: boolean;
  hasActivity: boolean;
  summaryId: string;
  summaryEn: string;
  highlights: ServiceUserHighlight[];
  lastActivityAt: string | null;
}

export interface EcosystemAggregatorEnv {
  INTERNAL_RPC_SECRET?: string;
  // Cross-Worker Service Bindings (1 binding per Cloudflare Worker repo; serves all its subdomains)
  VZMAIL?: CfFetcher;
  VZDESK?: CfFetcher;
  VZRTC?: CfFetcher;
  VZFILES?: CfFetcher;
  VZCONVERT?: CfFetcher;
  VZSEARCH?: CfFetcher;
  VZBUILDER?: CfFetcher;
  VZLIBRARY?: CfFetcher;
  VZJOURNAL?: CfFetcher;
  VZCULTURE?: CfFetcher;
  VZGREEN?: CfFetcher;
  VZMENFESS?: CfFetcher;
  VZFORUM?: CfFetcher;
  VZFITHEALTH?: CfFetcher;
  VZTOUR?: CfFetcher;
  VZGAMES?: CfFetcher;
  VZAPP?: CfFetcher;
  VZBLOG?: CfFetcher;
  VZADS?: CfFetcher;
  VZPAY?: CfFetcher;
  VZCODEPLACE?: CfFetcher;
  VZPLATFORM?: CfFetcher;
  VZPROFILE?: CfFetcher;
  VZSUPPORT?: CfFetcher;
  VZNURDB?: CfFetcher;
  // Optional Direct Read-Only D1 Bindings for immediate legacy Auth0 compatibility
  // Note: VZ Mail (`mail.vz.gay`) uses ephemeral KV (`MAIL_TRANSIT_KV`), NOT D1.
  // Only VZ Links (`links.vz.gay` / `imy.li`) uses D1 (`vzlinks-db`).
  SVC_LINKS_DB?: CfD1Database;
  SVC_DESK_DB?: CfD1Database;
  SVC_DATA_DB?: CfD1Database;
  SVC_FILES_DB?: CfD1Database;
  SVC_CONVERT_DB?: CfD1Database;
  SVC_BUILDER_DB?: CfD1Database;
  SVC_BUILDER_BLOG_DB?: CfD1Database;
  SVC_BUILDER_BUSINESS_DB?: CfD1Database;
  SVC_LIBRARY_DB?: CfD1Database;
  SVC_GAMES_DB?: CfD1Database;
  SVC_GREEN_DB?: CfD1Database;
  SVC_MENFESS_DB?: CfD1Database;
  SVC_ADS_DB?: CfD1Database;
  SVC_CODEPLACE_DB?: CfD1Database;
  SVC_SUPPORT_DB?: CfD1Database;
  SVC_FORUM_DB?: CfD1Database;
  SVC_JOURNAL_DB?: CfD1Database;
}

export interface UserIdentityContext {
  vzSub: string;
  legacyAuth0Sub: string | null;
  primaryEmail: string;
  vzMail: string;
  vzMailActivated?: boolean;
  publicSlug: string;
  billingCity: string;
  billingCurrency: 'IDR' | 'USD';
}

const WORKER_GROUP_BINDING_MAP: Partial<Record<ServiceWorkerGroup, keyof EcosystemAggregatorEnv>> = {
  vzmail: 'VZMAIL',
  vzdesk: 'VZDESK',
  vzrtc: 'VZRTC',
  vzfiles: 'VZFILES',
  vzconvert: 'VZCONVERT',
  vzsearch: 'VZSEARCH',
  vzbuilder: 'VZBUILDER',
  vzlibrary: 'VZLIBRARY',
  vzjournal: 'VZJOURNAL',
  vzculture: 'VZCULTURE',
  vzgreen: 'VZGREEN',
  vzmenfess: 'VZMENFESS',
  vzforum: 'VZFORUM',
  vzfithealth: 'VZFITHEALTH',
  vztour: 'VZTOUR',
  vzgames: 'VZGAMES',
  vzapp: 'VZAPP',
  vzblog: 'VZBLOG',
  vzads: 'VZADS',
  vzpay: 'VZPAY',
  vzcodeplace: 'VZCODEPLACE',
  vzplatform: 'VZPLATFORM',
  vzprofile: 'VZPROFILE',
  vzsupport: 'VZSUPPORT',
  vznurdb: 'VZNURDB',
};

// Cloudflare Pages projects cannot be targeted via Workers `[[services]]` Service Bindings
// (Cloudflare API error 10143). When no Service Binding is attached, query their internal
// read-only summary endpoint over HTTPS with X-VZ-Internal-Secret and a tight timeout.
const PAGES_SUMMARY_ORIGIN_MAP: Partial<Record<ServiceWorkerGroup, string>> = {
  vzfiles: 'https://files.vz.gay',
  vzapp: 'https://app.vz.gay',
  vzads: 'https://ads.vz.gay',
};

/**
 * Executes a strictly guarded read-only SELECT query on a sibling service D1 database.
 * Throws immediately if SQL attempts any mutation or omits a parameterized WHERE scope.
 */
async function safeReadOnlyFirst<T>(
  db: CfD1Database,
  sql: string,
  params: unknown[]
): Promise<T | null> {
  const guard = assertReadOnlyUserSelectSql(sql);
  if (!guard.safe) {
    throw new Error(`READ_ONLY_GUARD_BLOCKED:${guard.reason}`);
  }
  try {
    return await db.prepare(sql).bind(...params).first<T>();
  } catch {
    return null;
  }
}

async function fetchServiceBindingSummary(
  fetcher: CfFetcher,
  secret: string | undefined,
  serviceId: string,
  domain: string,
  identity: UserIdentityContext
): Promise<Omit<ServiceUserSnapshot, 'serviceId'> | null> {
  if (!secret) return null;
  try {
    const url = `https://internal.vz.gay/internal/v1/user-summary?serviceId=${encodeURIComponent(
      serviceId
    )}&domain=${encodeURIComponent(domain)}`;
    const resp = await fetcher.fetch(url, {
      method: 'GET',
      headers: {
        'X-VZ-Internal-Secret': secret,
        'X-VZ-User-Sub': identity.vzSub,
        'X-VZ-Legacy-Sub': identity.legacyAuth0Sub || '',
        'X-VZ-User-Email': identity.primaryEmail,
        'X-VZ-Mail': identity.vzMail,
        'X-VZ-User-VzMail': identity.vzMail,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      ok?: boolean;
      hasActivity?: boolean;
      summaryId?: string;
      summaryEn?: string;
      highlights?: ServiceUserHighlight[];
      lastActivityAt?: string | null;
    };
    if (!data || data.ok === false) return null;
    return {
      connected: true,
      hasActivity: Boolean(data.hasActivity),
      summaryId: String(data.summaryId || 'Terhubung ke Akun VZ'),
      summaryEn: String(data.summaryEn || 'Connected to VZ Account'),
      highlights: Array.isArray(data.highlights) ? data.highlights.slice(0, 4) : [],
      lastActivityAt: data.lastActivityAt ? String(data.lastActivityAt) : null,
    };
  } catch {
    return null;
  }
}

async function fetchPagesHttpsSummary(
  origin: string,
  secret: string | undefined,
  serviceId: string,
  domain: string,
  identity: UserIdentityContext
): Promise<Omit<ServiceUserSnapshot, 'serviceId'> | null> {
  if (!secret) return null;
  try {
    const url = `${origin}/internal/v1/user-summary?serviceId=${encodeURIComponent(
      serviceId
    )}&domain=${encodeURIComponent(domain)}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        'X-VZ-Internal-Secret': secret,
        'X-VZ-User-Sub': identity.vzSub,
        'X-VZ-Legacy-Sub': identity.legacyAuth0Sub || '',
        'X-VZ-User-Email': identity.primaryEmail,
        'X-VZ-Mail': identity.vzMail,
        'X-VZ-User-VzMail': identity.vzMail,
      },
      signal: AbortSignal.timeout(2500),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      ok?: boolean;
      hasActivity?: boolean;
      summaryId?: string;
      summaryEn?: string;
      highlights?: ServiceUserHighlight[];
      lastActivityAt?: string | null;
    };
    if (!data || data.ok === false) return null;
    return {
      connected: true,
      hasActivity: Boolean(data.hasActivity),
      summaryId: String(data.summaryId || 'Terhubung ke Akun VZ'),
      summaryEn: String(data.summaryEn || 'Connected to VZ Account'),
      highlights: Array.isArray(data.highlights) ? data.highlights.slice(0, 4) : [],
      lastActivityAt: data.lastActivityAt ? String(data.lastActivityAt) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Direct Read-Only D1 fallback with per-subdomain scoping for multi-subdomain Workers
 * before each Worker exposes `/internal/v1/user-summary?serviceId=...`.
 * Every query is strictly SELECT + parameterized WHERE bound to the signed-in user.
 */
async function queryDirectReadOnlyD1(
  serviceId: string,
  env: EcosystemAggregatorEnv,
  identity: UserIdentityContext
): Promise<Omit<ServiceUserSnapshot, 'serviceId'> | null> {
  const { subs, emails } = buildUserIdentityCandidates({
    vzSub: identity.vzSub,
    legacyAuth0Sub: identity.legacyAuth0Sub,
    primaryEmail: identity.primaryEmail,
    vzMail: identity.vzMail,
  });
  const sub0 = subs[0] || identity.vzSub;
  const sub1 = subs[1] || sub0;
  const email0 = emails[0] || identity.primaryEmail;
  const email1 = emails[1] || email0;

  // ── Multi-subdomain Worker: vzmail (`mail` = ephemeral KV, `links` = vzlinks-db) ─
  if (serviceId === 'mail') {
    // VZ Mail uses ephemeral KV (`MAIL_TRANSIT_KV`) + R2 (`vzlinks-media`), zero D1 DB.
    return {
      connected: true,
      hasActivity: true,
      summaryId: `Kotak surat aktif: ${identity.vzMail}`,
      summaryEn: `Active inbox: ${identity.vzMail}`,
      highlights: [
        { labelId: 'Alamat surat', labelEn: 'Mailbox', value: identity.vzMail },
      ],
      lastActivityAt: null,
    };
  }

  if (serviceId === 'links' && env.SVC_LINKS_DB) {
    const bio = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_LINKS_DB,
      `SELECT COUNT(*) AS total FROM bio_pages WHERE owner_sub IN (?, ?) OR LOWER(owner_email) IN (?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const shorts = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_LINKS_DB,
      `SELECT COUNT(*) AS total FROM shortlinks WHERE owner_sub IN (?, ?) OR LOWER(owner_email) IN (?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const bioCount = Number(bio?.total || 0);
    const shortCount = Number(shorts?.total || 0);
    return {
      connected: true,
      hasActivity: bioCount + shortCount > 0,
      summaryId:
        bioCount + shortCount > 0
          ? `${bioCount} halaman bio · ${shortCount} tautan pendek imy.li`
          : 'Belum ada halaman bio atau tautan pendek',
      summaryEn:
        bioCount + shortCount > 0
          ? `${bioCount} bio pages · ${shortCount} imy.li short links`
          : 'No bio pages or short links yet',
      highlights: [
        { labelId: 'Halaman bio', labelEn: 'Bio pages', value: String(bioCount) },
        { labelId: 'Tautan pendek', labelEn: 'Short links', value: String(shortCount) },
      ],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzdesk ─────────────────────────────────────────────────────────
  if (serviceId === 'desk' && env.SVC_DESK_DB) {
    const row = await safeReadOnlyFirst<{ total: number; last_updated: string | null }>(
      env.SVC_DESK_DB,
      `SELECT COUNT(*) AS total, MAX(updated_at) AS last_updated
       FROM documents
       WHERE owner_sub IN (?, ?) OR LOWER(owner_email) IN (?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const total = Number(row?.total || 0);
    return {
      connected: true,
      hasActivity: total > 0,
      summaryId: total > 0 ? `${total} dokumen tersimpan di VZ Desk` : 'Belum ada dokumen',
      summaryEn: total > 0 ? `${total} documents saved in VZ Desk` : 'No documents yet',
      highlights: [{ labelId: 'Dokumen Anda', labelEn: 'Your documents', value: String(total) }],
      lastActivityAt: row?.last_updated || null,
    };
  }

  // ── Multi-subdomain Worker: vzbuilder (`builder` + `go-blog` + `business`) ─
  if (serviceId === 'builder' && env.SVC_BUILDER_DB) {
    const sites = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_BUILDER_DB,
      `SELECT COUNT(*) AS total FROM sites WHERE owner_sub IN (?, ?) OR LOWER(owner_email) IN (?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const sCount = Number(sites?.total || 0);
    return {
      connected: true,
      hasActivity: sCount > 0,
      summaryId: sCount > 0 ? `${sCount} situs web aktif di VZ Builder` : 'Belum ada situs web',
      summaryEn: sCount > 0 ? `${sCount} active websites in VZ Builder` : 'No websites yet',
      highlights: [{ labelId: 'Situs aktif', labelEn: 'Active sites', value: String(sCount) }],
      lastActivityAt: null,
    };
  }

  const blogDb = env.SVC_BUILDER_BLOG_DB || env.SVC_BUILDER_DB;
  if (serviceId === 'go-blog' && blogDb) {
    const posts = await safeReadOnlyFirst<{ total: number }>(
      blogDb,
      `SELECT COUNT(*) AS total FROM blog_posts WHERE LOWER(owner_email) IN (?, ?)`,
      [email0, email1]
    );
    const pCount = Number(posts?.total || 0);
    return {
      connected: true,
      hasActivity: pCount > 0,
      summaryId: pCount > 0 ? `${pCount} artikel terbit di Go-Blog` : 'Belum ada artikel blog',
      summaryEn: pCount > 0 ? `${pCount} published posts on Go-Blog` : 'No blog posts yet',
      highlights: [{ labelId: 'Artikel blog', labelEn: 'Blog posts', value: String(pCount) }],
      lastActivityAt: null,
    };
  }

  const businessDb = env.SVC_BUILDER_BUSINESS_DB || env.SVC_BUILDER_DB;
  if (serviceId === 'business' && businessDb) {
    const prods = await safeReadOnlyFirst<{ total: number }>(
      businessDb,
      `SELECT COUNT(*) AS total FROM marketplace_products WHERE LOWER(owner_email) IN (?, ?)`,
      [email0, email1]
    );
    const count = Number(prods?.total || 0);
    return {
      connected: true,
      hasActivity: count > 0,
      summaryId: count > 0 ? `${count} produk & etalase aktif di VZ Business` : 'Belum ada etalase bisnis',
      summaryEn: count > 0 ? `${count} active products on VZ Business` : 'No business listings yet',
      highlights: [{ labelId: 'Produk katalog', labelEn: 'Catalog items', value: String(count) }],
      lastActivityAt: null,
    };
  }

  // ── Multi-subdomain Worker: vzlibrary (`library`, `books`, `comic`, `manga`, `science-knowledge`)
  if (
    (serviceId === 'library' ||
      serviceId === 'books' ||
      serviceId === 'comic' ||
      serviceId === 'manga' ||
      serviceId === 'science-knowledge') &&
    env.SVC_LIBRARY_DB
  ) {
    const bm = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_LIBRARY_DB,
      `SELECT COUNT(*) AS total FROM library_bookmarks WHERE user_id IN (?, ?, ?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const count = Number(bm?.total || 0);
    const labelMap: Record<string, { id: string; en: string }> = {
      library: { id: 'markah perpustakaan terpadu', en: 'unified library bookmarks' },
      books: { id: 'markah buku digital', en: 'digital book bookmarks' },
      comic: { id: 'seri komik tersimpan', en: 'saved comic series' },
      manga: { id: 'seri manga diikuti', en: 'followed manga series' },
      'science-knowledge': { id: 'artikel & riset sains tersimpan', en: 'saved science articles' },
    };
    const lbl = labelMap[serviceId] || labelMap.library;
    return {
      connected: true,
      hasActivity: count > 0,
      summaryId: count > 0 ? `${count} ${lbl.id}` : 'Belum ada markah bacaan',
      summaryEn: count > 0 ? `${count} ${lbl.en}` : 'No saved bookmarks yet',
      highlights: [{ labelId: 'Markah tersimpan', labelEn: 'Saved bookmarks', value: String(count) }],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzgames ────────────────────────────────────────────────────────
  if (serviceId === 'games' && env.SVC_GAMES_DB) {
    const fav = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_GAMES_DB,
      `SELECT COUNT(*) AS total FROM user_favorites WHERE user_id IN (?, ?, ?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const scores = await safeReadOnlyFirst<{ total: number; best: number | null }>(
      env.SVC_GAMES_DB,
      `SELECT COUNT(*) AS total, MAX(score) AS best FROM game_scores WHERE player_sub IN (?, ?)`,
      [sub0, sub1]
    );
    const favCount = Number(fav?.total || 0);
    const scoreCount = Number(scores?.total || 0);
    return {
      connected: true,
      hasActivity: favCount + scoreCount > 0,
      summaryId:
        favCount + scoreCount > 0
          ? `${favCount} gim favorit · ${scoreCount} riwayat skor`
          : 'Belum ada riwayat permainan',
      summaryEn:
        favCount + scoreCount > 0
          ? `${favCount} favorite games · ${scoreCount} recorded scores`
          : 'No play history yet',
      highlights: [
        { labelId: 'Gim favorit', labelEn: 'Favorites', value: String(favCount) },
        { labelId: 'Skor tertinggi', labelEn: 'Best score', value: String(scores?.best ?? 0) },
      ],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzmenfess ──────────────────────────────────────────────────────
  if (serviceId === 'menfess' && env.SVC_MENFESS_DB) {
    const profile = await safeReadOnlyFirst<{ handle: string | null }>(
      env.SVC_MENFESS_DB,
      `SELECT handle FROM sso_profiles WHERE auth0_sub IN (?, ?) LIMIT 1`,
      [sub0, sub1]
    );
    const hasProfile = Boolean(profile?.handle);
    return {
      connected: true,
      hasActivity: hasProfile,
      summaryId: hasProfile
        ? `Handle aktif @${profile!.handle} di VZ Menfess`
        : 'Siap digunakan dengan Akun VZ Anda',
      summaryEn: hasProfile
        ? `Active handle @${profile!.handle} on VZ Menfess`
        : 'Ready with your VZ Account',
      highlights: hasProfile
        ? [{ labelId: 'Handle Menfess', labelEn: 'Menfess handle', value: `@${profile!.handle}` }]
        : [],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzfiles ────────────────────────────────────────────────────────
  if (serviceId === 'files' && env.SVC_FILES_DB) {
    const vault = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_FILES_DB,
      `SELECT COUNT(*) AS total FROM user_vaults WHERE sub IN (?, ?)`,
      [sub0, sub1]
    );
    const count = Number(vault?.total || 0);
    return {
      connected: true,
      hasActivity: count > 0,
      summaryId: count > 0 ? 'Brankas berkas pribadi aktif' : 'Belum ada berkas tersimpan',
      summaryEn: count > 0 ? 'Personal file vault active' : 'No saved files yet',
      highlights: [{ labelId: 'Status brankas', labelEn: 'Vault status', value: count > 0 ? 'Aktif' : 'Kosong' }],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzcodeplace ────────────────────────────────────────────────────
  if (serviceId === 'codeplace' && env.SVC_CODEPLACE_DB) {
    const subsRes = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_CODEPLACE_DB,
      `SELECT COUNT(*) AS total FROM codeplace_submissions WHERE LOWER(contact_email) IN (?, ?)`,
      [email0, email1]
    );
    const count = Number(subsRes?.total || 0);
    return {
      connected: true,
      hasActivity: count > 0,
      summaryId: count > 0 ? `${count} proyek dikirimkan ke Codeplace` : 'Belum ada kiriman kode',
      summaryEn: count > 0 ? `${count} projects submitted to Codeplace` : 'No code submissions yet',
      highlights: [{ labelId: 'Kiriman proyek', labelEn: 'Submissions', value: String(count) }],
      lastActivityAt: null,
    };
  }

  // ── Worker: vzgreen ────────────────────────────────────────────────────────
  if (serviceId === 'green' && env.SVC_GREEN_DB) {
    const actions = await safeReadOnlyFirst<{ total: number }>(
      env.SVC_GREEN_DB,
      `SELECT COUNT(*) AS total FROM green_actions WHERE user_sub IN (?, ?) OR LOWER(user_email) IN (?, ?)`,
      [sub0, sub1, email0, email1]
    );
    const count = Number(actions?.total || 0);
    return {
      connected: true,
      hasActivity: count > 0,
      summaryId: count > 0 ? `${count} aksi hijau diikuti di VZ Green` : 'Belum ada catatan aksi hijau',
      summaryEn: count > 0 ? `${count} green actions joined on VZ Green` : 'No green actions yet',
      highlights: [{ labelId: 'Aksi hijau', labelEn: 'Green actions', value: String(count) }],
      lastActivityAt: null,
    };
  }

  return null;
}

export async function aggregateUserEcosystemOverview(
  env: EcosystemAggregatorEnv,
  identity: UserIdentityContext
): Promise<ServiceUserSnapshot[]> {
  const tasks = VZ_ECOSYSTEM_SERVICES.map(async (svc): Promise<ServiceUserSnapshot> => {
    const isLive = isServiceLiveAvailable(svc);

    // 1. Public services (no personal account data required, e.g. blog.vz.gay, search.vz.gay)
    if (svc.accountScope === 'public') {
      return {
        serviceId: svc.id,
        connected: false,
        hasActivity: false,
        summaryId: isLive
          ? 'Akses publik terbuka · tidak memerlukan data akun pribadi'
          : 'Layanan publik dalam pengembangan',
        summaryEn: isLive
          ? 'Open public access · no personal account data required'
          : 'Public service in development',
        highlights: [],
        lastActivityAt: null,
      };
    }

    // 2. Showcase & partner live apps (e.g. WiyataxLMS, OmniPost AI, SkripX, LoveLogic AI)
    if (svc.accountScope === 'showcase') {
      return {
        serviceId: svc.id,
        connected: false,
        hasActivity: false,
        summaryId: 'Aplikasi showcase aktif ekosistem VZ · buka langsung',
        summaryEn: 'Live VZ ecosystem showcase app · open directly',
        highlights: [],
        lastActivityAt: null,
      };
    }

    // 3. Dashboard-owned services (VZ Profile & VZ Pay / Unify)
    if (svc.id === 'profile') {
      return {
        serviceId: svc.id,
        connected: true,
        hasActivity: true,
        summaryId: `profile.vz.gay/${identity.publicSlug}`,
        summaryEn: `profile.vz.gay/${identity.publicSlug}`,
        highlights: [
          {
            labelId: 'Tautan publik',
            labelEn: 'Public link',
            value: `profile.vz.gay/${identity.publicSlug}`,
          },
        ],
        lastActivityAt: null,
      };
    }

    if (svc.id === 'pay' || svc.id === 'unify') {
      const ready = Boolean(identity.billingCity);
      return {
        serviceId: svc.id,
        connected: true,
        hasActivity: ready,
        summaryId: ready
          ? `Alamat penagihan siap (${identity.billingCity} · ${identity.billingCurrency})`
          : 'Lengkapi profil penagihan Anda di Info pribadi',
        summaryEn: ready
          ? `Billing profile ready (${identity.billingCity} · ${identity.billingCurrency})`
          : 'Complete your billing profile in Personal info',
        highlights: [
          { labelId: 'Mata uang', labelEn: 'Currency', value: identity.billingCurrency },
        ],
        lastActivityAt: null,
      };
    }

    // 4. WonderPlace is hosted externally (not a Cloudflare Worker)
    if (svc.id === 'wonderplace' || svc.workerGroup === 'external') {
      return {
        serviceId: svc.id,
        connected: false,
        hasActivity: false,
        summaryId: 'Portal eksternal · buka langsung untuk mengelola akun Anda',
        summaryEn: 'External portal · open directly to manage your account',
        highlights: [],
        lastActivityAt: null,
      };
    }

    // 4b. VZ Mail opt-in guard: if user hasn't opted in yet, report reserved handle status cleanly
    if (svc.id === 'mail' && identity.vzMailActivated === false) {
      return {
        serviceId: svc.id,
        connected: true,
        hasActivity: false,
        summaryId: `${identity.vzMail} sudah di-reserve · Belum diaktifkan (Opt-in di Info pribadi atau VZ Mail)`,
        summaryEn: `${identity.vzMail} is reserved for you · Not yet activated (Opt-in required)`,
        highlights: [
          { labelId: 'Alamat dicadangkan', labelEn: 'Reserved address', value: identity.vzMail },
          { labelId: 'Status aktivasi', labelEn: 'Activation status', value: 'Belum diaktifkan' },
        ],
        lastActivityAt: null,
      };
    }

    // 5. Try zero-latency Cross-Worker Service Binding RPC via parent Worker group
    const bindingKey = WORKER_GROUP_BINDING_MAP[svc.workerGroup];
    const fetcher = bindingKey ? (env[bindingKey] as CfFetcher | undefined) : undefined;
    if (fetcher) {
      const rpcRes = await fetchServiceBindingSummary(
        fetcher,
        env.INTERNAL_RPC_SECRET,
        svc.id,
        svc.domain,
        identity
      );
      if (rpcRes) {
        return { serviceId: svc.id, ...rpcRes };
      }
    } else {
      // 5b. HTTPS fallback for Cloudflare Pages projects (`vzfiles`, `vzapp`, `vzads`)
      const pagesOrigin = PAGES_SUMMARY_ORIGIN_MAP[svc.workerGroup];
      if (pagesOrigin) {
        const pagesRes = await fetchPagesHttpsSummary(
          pagesOrigin,
          env.INTERNAL_RPC_SECRET,
          svc.id,
          svc.domain,
          identity
        );
        if (pagesRes) {
          return { serviceId: svc.id, ...pagesRes };
        }
      }
    }

    // 6. Fallback to direct strictly read-only user-scoped D1 query (legacy Auth0 compatible)
    const d1Res = await queryDirectReadOnlyD1(svc.id, env, identity);
    if (d1Res) {
      return { serviceId: svc.id, ...d1Res };
    }

    // 7. Graceful default when service binding / read-only D1 isn't attached yet
    return {
      serviceId: svc.id,
      connected: isLive,
      hasActivity: false,
      summaryId: isLive
        ? 'Terhubung dengan Akun VZ Anda'
        : 'Dalam pengembangan & persiapan integrasi',
      summaryEn: isLive
        ? 'Available with your VZ Account'
        : 'In development & integration preparation',
      highlights: [],
      lastActivityAt: null,
    };
  });

  return Promise.all(tasks);
}

export function buildPlatformCatalogPayload() {
  const stats = getEcosystemCatalogStats(VZ_ECOSYSTEM_SERVICES);
  return {
    version: '2026-12',
    issuer: 'https://accounts.vz.gay',
    dashboard: 'https://myaccount.vz.gay',
    profileBaseUrl: 'https://profile.vz.gay',
    payBaseUrl: 'https://pay.vz.gay',
    totalServices: stats.total,
    liveServices: stats.live,
    upcomingServices: stats.upcoming,
    services: VZ_ECOSYSTEM_SERVICES.map((svc) => ({
      id: svc.id,
      name: svc.name,
      url: svc.url,
      domain: svc.domain,
      relatedDomains: svc.relatedDomains ?? [],
      liveChildren: svc.liveChildren ?? [],
      category: svc.categoryKey,
      status: svc.status,
      isLiveAvailable: isServiceLiveAvailable(svc),
      accountScope: svc.accountScope,
      summary: svc.summary,
    })),
  };
}
