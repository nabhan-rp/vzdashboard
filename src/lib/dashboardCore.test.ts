import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertReadOnlyUserSelectSql,
  AVATAR_MAX_BYTES,
  buildAccountsAuthorizeUrl,
  buildAccountsSocialLinkUrl,
  buildUserIdentityCandidates,
  canClaimPublicSlug,
  canUnlinkSocialProvider,
  detectAvatarMimeAndValidate,
  evaluateVzMailActivationRequest,
  filterEcosystemServices,
  generatePkceVerifier,
  getEcosystemCatalogStats,
  mergeConnectedApps,
  normalizeConnectedAppsFromRpc,
  normalizeServiceSummaryPayload,
  normalizeSocialProvidersFromRpc,
  parseSocialProviderAvailability,
  sanitizePublicUrl,
  searchDashboardActions,
  validateBillingProfile,
  validatePublicSlug,
  VZ_ECOSYSTEM_SERVICES,
} from './dashboardCore.ts';

test('public profile slug validation enforces format and blocks reserved & anti-abuse handles', () => {
  assert.equal(validatePublicSlug('nadia.putri').valid, true);
  assert.equal(validatePublicSlug('@Nadia_Putri-99').normalized, 'nadia_putri-99');
  assert.equal(validatePublicSlug('ab').reason, 'TOO_SHORT');
  assert.equal(validatePublicSlug('-nadia').reason, 'EDGE_SEPARATOR');
  assert.equal(validatePublicSlug('nadia..putri').reason, 'CONSECUTIVE_SEPARATOR');
  for (const slug of [
    'admin',
    'pay',
    'myaccount',
    'bca.resmi',
    'jokowi_id',
    'kemenkeu',
    'slotgacor88',
    'nabhan.rp',
    'vz.official',
    '123456',
    'wisatamasalalu',
  ]) {
    assert.equal(validatePublicSlug(slug).reason, 'RESERVED', `${slug} must be RESERVED`);
  }
});

test('public profile slug tombstone policy blocks hijacking active and retired slugs', () => {
  const okSame = canClaimPublicSlug({
    candidateSlug: 'nadia.putri',
    actorSub: 'vzu_1',
    currentSlug: 'nadia.putri',
  });
  assert.equal(okSame.allowed, true);

  const taken = canClaimPublicSlug({
    candidateSlug: 'budi.santoso',
    actorSub: 'vzu_1',
    currentSlug: 'nadia.putri',
    existingActiveOwnerSub: 'vzu_2',
  });
  assert.equal(taken.allowed, false);
  assert.equal(taken.reason, 'SLUG_TAKEN');

  const retired = canClaimPublicSlug({
    candidateSlug: 'old.handle',
    actorSub: 'vzu_1',
    currentSlug: 'nadia.putri',
    tombstone: {
      slug: 'old.handle',
      ownerSub: 'vzu_2',
      replacedBySlug: 'new.handle',
      reason: 'renamed',
      retiredAt: '2026-10-01T00:00:00Z',
    },
  });
  assert.equal(retired.allowed, false);
  assert.equal(retired.reason, 'SLUG_RETIRED');
});

test('public URL sanitizer allows http/https and blocks javascript/data schemes', () => {
  assert.equal(sanitizePublicUrl('https://nabhanrp.com').valid, true);
  assert.equal(sanitizePublicUrl('nabhanrp.com/blog').url, 'https://nabhanrp.com/blog');
  assert.equal(sanitizePublicUrl('').valid, true);
  assert.equal(sanitizePublicUrl('javascript:alert(1)').valid, false);
  assert.equal(sanitizePublicUrl('data:text/html,<script>alert(1)</script>').valid, false);
});

test('VZ Pay billing profile validator normalizes Indonesian phones and checks required fields', () => {
  const good = validateBillingProfile({
    companyName: 'Studio Kreatif Nusantara',
    addressLine1: 'Jl. Dago Pakar Raya No. 42',
    city: 'Bandung',
    stateProvince: 'Jawa Barat',
    postalCode: '40198',
    countryCode: 'id',
    billingPhone: '0812-3456-7890',
    preferredCurrency: 'IDR',
    paperlessReceiptDefault: true,
    autoRenewDefault: true,
  });
  assert.equal(good.valid, true);
  assert.equal(good.sanitized.countryCode, 'ID');
  assert.equal(good.sanitized.billingPhone, '+6281234567890');
  assert.equal(good.sanitized.paperlessReceiptDefault, true);

  const bad = validateBillingProfile({
    addressLine1: 'Jl',
    city: '',
    stateProvince: '',
    postalCode: '!',
    countryCode: '123',
    billingPhone: 'abc',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.addressLine1);
  assert.ok(bad.errors.city);
  assert.ok(bad.errors.postalCode);
  assert.ok(bad.errors.billingPhone);
});

test('avatar magic-byte validator accepts PNG/JPEG/WebP/AVIF and rejects SVG/HTML/oversized payloads', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.deepEqual(detectAvatarMimeAndValidate(png), { valid: true, mime: 'image/png' });

  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(detectAvatarMimeAndValidate(jpeg), { valid: true, mime: 'image/jpeg' });

  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.deepEqual(detectAvatarMimeAndValidate(webp), { valid: true, mime: 'image/webp' });

  const svg = new TextEncoder().encode('<svg onload=alert(1)></svg>');
  assert.equal(detectAvatarMimeAndValidate(svg).valid, false);
  assert.equal(detectAvatarMimeAndValidate(svg).reason, 'AVATAR_UNSUPPORTED_FORMAT');

  const huge = new Uint8Array(AVATAR_MAX_BYTES + 1);
  assert.equal(detectAvatarMimeAndValidate(huge).reason, 'AVATAR_TOO_LARGE');
});

test('unlink social provider guard prevents locking out the last sign-in method', () => {
  assert.equal(
    canUnlinkSocialProvider({
      passwordEnabled: false,
      primaryEmailVerified: false,
      passkeyCount: 0,
      linkedSocialCount: 1,
    }).allowed,
    false
  );
  assert.equal(
    canUnlinkSocialProvider({
      passwordEnabled: false,
      primaryEmailVerified: true,
      passkeyCount: 0,
      linkedSocialCount: 1,
    }).allowed,
    true
  );
});

test('OIDC PKCE authorize URL builder generates valid S256 challenge for accounts.vz.gay', async () => {
  const verifier = generatePkceVerifier(64);
  assert.equal(verifier.length, 64);
  const url = await buildAccountsAuthorizeUrl({
    accountsOrigin: 'https://accounts.vz.gay',
    clientId: 'vzmyaccount',
    redirectUri: 'https://myaccount.vz.gay/auth/callback',
    state: 'state123',
    codeVerifier: verifier,
    nonce: 'nonce456',
  });
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://accounts.vz.gay');
  assert.equal(parsed.pathname, '/oauth/authorize');
  assert.equal(parsed.searchParams.get('client_id'), 'vzmyaccount');
  assert.equal(parsed.searchParams.get('code_challenge_method'), 'S256');
  assert.ok((parsed.searchParams.get('code_challenge') || '').length >= 43);
});

test('read-only D1 query guard enforces single SELECT with parameterized WHERE scope', () => {
  assert.equal(
    assertReadOnlyUserSelectSql('SELECT COUNT(*) AS total FROM documents WHERE owner_sub = ?').safe,
    true
  );
  assert.equal(
    assertReadOnlyUserSelectSql('DELETE FROM documents WHERE owner_sub = ?').safe,
    false
  );
  assert.equal(
    assertReadOnlyUserSelectSql('UPDATE documents SET title = ? WHERE owner_sub = ?').safe,
    false
  );
  assert.equal(
    assertReadOnlyUserSelectSql('SELECT * FROM documents').reason,
    'USER_WHERE_SCOPE_REQUIRED'
  );
  assert.equal(
    assertReadOnlyUserSelectSql('SELECT * FROM documents WHERE owner_sub = ?; DROP TABLE documents').reason,
    'MULTI_STATEMENT_BLOCKED'
  );
  assert.equal(
    assertReadOnlyUserSelectSql("SELECT * FROM documents WHERE owner_sub = 'hardcoded'").reason,
    'PARAMETERIZED_BINDING_REQUIRED'
  );
});

test('dual-identity resolver deduplicates VZ sub, legacy Auth0 sub, primary email, and @imy.li', () => {
  const res = buildUserIdentityCandidates({
    vzSub: 'vzu_8f4c92a1e7b30d54',
    legacyAuth0Sub: 'auth0|67a9f2301b9c',
    primaryEmail: 'Nadia.Santoso@gmail.com',
    vzMail: 'nadia.putri@imy.li',
  });
  assert.deepEqual(res.subs, ['vzu_8f4c92a1e7b30d54', 'auth0|67a9f2301b9c']);
  assert.deepEqual(res.emails, ['nadia.santoso@gmail.com', 'nadia.putri@imy.li']);
});

test('ecosystem service catalog matches 64 total (37 live + 27 upcoming) and multi-axis filtering', () => {
  const stats = getEcosystemCatalogStats(VZ_ECOSYSTEM_SERVICES);
  assert.equal(stats.total, 64);
  assert.equal(stats.live, 37);
  assert.equal(stats.upcoming, 27);
  assert.equal(stats.showcase, 6);

  // Multi-subdomain cards sharing 1 Worker group
  const libraryCards = VZ_ECOSYSTEM_SERVICES.filter((s) => s.workerGroup === 'vzlibrary');
  assert.deepEqual(
    libraryCards.map((s) => s.id).sort(),
    ['books', 'comic', 'library', 'manga', 'science-knowledge']
  );
  const mailCards = VZ_ECOSYSTEM_SERVICES.filter((s) => s.workerGroup === 'vzmail');
  assert.deepEqual(
    mailCards.map((s) => s.id).sort(),
    ['links', 'mail']
  );
  const builderCards = VZ_ECOSYSTEM_SERVICES.filter((s) => s.workerGroup === 'vzbuilder');
  assert.ok(['builder', 'go-blog', 'business'].every((id) => builderCards.some((c) => c.id === id)));

  // Multi-axis filters
  assert.equal(filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { availability: 'live' }).length, 37);
  assert.equal(filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { availability: 'upcoming' }).length, 27);
  assert.equal(filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { accountScope: 'showcase' }).length, 6);
  assert.ok(
    filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { accountScope: 'public' }).some((s) => s.id === 'blog')
  );
  assert.ok(
    filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { query: 'menfess' }).some((s) => s.id === 'menfess')
  );
  assert.ok(
    filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { query: 'talk.vz.gay' }).some(
      (s) => s.id === 'realtime-comm-group'
    )
  );
  assert.ok(
    filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, { category: 'education' }).some(
      (s) => s.id === 'library'
    )
  );
  assert.ok(searchDashboardActions('vz pay').some((x) => x.section === 'personal'));
  assert.ok(searchDashboardActions('ekosistem').some((x) => x.section === 'services'));
});

test('VZ Mail opt-in activation requires explicit terms consent and is idempotent when active', () => {
  const denied = evaluateVzMailActivationRequest({
    alreadyActivated: false,
    acceptTerms: false,
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'VZMAIL_CONSENT_REQUIRED');

  const allowed = evaluateVzMailActivationRequest({
    alreadyActivated: false,
    acceptTerms: true,
  });
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.alreadyActivated, false);

  const already = evaluateVzMailActivationRequest({
    alreadyActivated: true,
    acceptTerms: false,
  });
  assert.equal(already.allowed, true);
  assert.equal(already.alreadyActivated, true);
});

test('normalizeServiceSummaryPayload supports bilingual & compact shapes and sanitizes read-only item URLs', () => {
  assert.equal(normalizeServiceSummaryPayload(null), null);
  assert.equal(normalizeServiceSummaryPayload({ ok: false }), null);

  const normalized = normalizeServiceSummaryPayload({
    ok: true,
    headline: '59 dokumen & 0 publikasi aktif',
    highlights: [
      { label: 'Dokumen saya', value: '59' },
      { labelId: 'Dibagikan ke saya', labelEn: 'Shared with me', value: '3' },
    ],
    recentItems: [
      {
        id: 'doc_1',
        title: 'Catatan Desain Q4',
        subtitle: 'docs.vz.gay · Privat',
        badge: 'Docs',
        url: 'https://docs.vz.gay/d/doc_1',
        updatedAt: '2026-12-08T18:30:00.000Z',
      },
      {
        id: 'doc_bad_url',
        title: 'Lampiran Tanpa Tautan Aman',
        url: 'javascript:alert(1)',
      },
    ],
    lastActivityAt: '2026-12-08T18:30:00.000Z',
  });

  assert.ok(normalized);
  assert.equal(normalized.hasActivity, true);
  assert.equal(normalized.summaryId, '59 dokumen & 0 publikasi aktif');
  assert.equal(normalized.summaryEn, '59 dokumen & 0 publikasi aktif');
  assert.equal(normalized.highlights.length, 2);
  assert.equal(normalized.highlights[0].labelId, 'Dokumen saya');
  assert.equal(normalized.highlights[0].labelEn, 'Dokumen saya');
  assert.equal(normalized.items.length, 2);
  assert.equal(normalized.items[0].url, 'https://docs.vz.gay/d/doc_1');
  assert.equal(normalized.items[1].url, undefined);

  // Compact contract returned by vzforum (`itemCount` + `status: "active"` without `hasActivity` or `items`)
  const forumActive = normalizeServiceSummaryPayload({
    serviceId: 'vzforum',
    status: 'active',
    headline: '4 diskusi & 19 balasan komunitas',
    itemCount: 23,
    lastActivityAt: '2026-12-16T18:03:05.127Z',
    highlights: [
      { label: 'Diskusi dibuat', value: '4' },
      { label: 'Balasan forum', value: '19' },
    ],
  });
  assert.ok(forumActive);
  assert.equal(forumActive.connected, true);
  assert.equal(forumActive.hasActivity, true);
  assert.equal(forumActive.summaryId, '4 diskusi & 19 balasan komunitas');
  assert.equal(forumActive.highlights.length, 2);

  const forumEmpty = normalizeServiceSummaryPayload({
    serviceId: 'vzforum',
    status: 'active',
    headline: 'Belum ada diskusi atau balasan forum',
    itemCount: 0,
    lastActivityAt: null,
    highlights: [
      { label: 'Diskusi dibuat', value: '0' },
      { label: 'Balasan forum', value: '0' },
    ],
  });
  assert.ok(forumEmpty);
  assert.equal(forumEmpty.connected, true);
  assert.equal(forumEmpty.hasActivity, false);
});

test('vzaccounts social OAuth link URL, RPC normalizer, and availability parser work cleanly', () => {
  const linkUrl = buildAccountsSocialLinkUrl({
    accountsOrigin: 'https://accounts.vz.gay/',
    provider: 'google',
    returnTo: 'https://myaccount.vz.gay/?section=security',
  });
  const parsed = new URL(linkUrl);
  assert.equal(parsed.origin, 'https://accounts.vz.gay');
  assert.equal(parsed.pathname, '/api/auth/social/google/start');
  assert.equal(parsed.searchParams.get('mode'), 'link');
  assert.equal(parsed.searchParams.get('return_to'), 'https://myaccount.vz.gay/?section=security');

  const normalized = normalizeSocialProvidersFromRpc([
    { provider: 'google', provider_email: 'user@gmail.com', linked_at: '2026-12-01T00:00:00Z' },
    { provider: 'github', email: 'user@github.com', linkedAt: '2026-12-02T00:00:00Z' },
    { provider: 'unknown_provider', email: 'x@y.com' },
  ]);
  assert.equal(normalized.length, 2);
  assert.deepEqual(normalized[0], {
    provider: 'google',
    email: 'user@gmail.com',
    linkedAt: '2026-12-01T00:00:00Z',
  });
  assert.equal(normalized[1].provider, 'github');

  const avail = parseSocialProviderAvailability({ google: true, github: true, apple: false });
  assert.equal(avail.google, true);
  assert.equal(avail.github, true);
  assert.equal(avail.apple, false);
  assert.equal(avail.tiktok, false);
});

test('normalizeConnectedAppsFromRpc and mergeConnectedApps unify OIDC consents and active ecosystem services without duplicates', () => {
  const rpcApps = normalizeConnectedAppsFromRpc([
    {
      client_id: 'vzconvert',
      client_name: 'VZ Convert',
      service_domain: 'convert.vz.gay',
      first_party: 1,
      scopes_json: '["openid","profile","email"]',
      granted_at: '2026-12-10T01:00:00Z',
    },
    {
      client_id: 'ext_partner',
      client_name: 'Partner App',
      service_domain: 'partner.example.com',
      first_party: 0,
      scopes: ['openid', 'email'],
      granted_at: '2026-12-09T01:00:00Z',
    },
  ]);

  assert.equal(rpcApps.length, 2);
  assert.equal(rpcApps[0].appCategory, 'ecosystem');
  assert.equal(rpcApps[1].appCategory, 'third_party');

  const merged = mergeConnectedApps({
    rpcApps,
    localApps: [
      {
        id: 'local_1',
        clientId: 'vzconvert',
        appName: 'VZ Convert',
        appDomain: 'convert.vz.gay',
        appCategory: 'ecosystem',
        scopes: ['openid'],
        grantedAt: '2026-12-08T00:00:00Z',
        lastUsedAt: '2026-12-11T05:00:00Z',
      },
    ],
    activeSnapshots: [
      { serviceId: 'convert', hasActivity: true, lastActivityAt: '2026-12-11T04:00:00Z' },
      { serviceId: 'desk', hasActivity: true, lastActivityAt: '2026-12-11T03:00:00Z' },
      { serviceId: 'games', hasActivity: false, lastActivityAt: null },
    ],
  });

  // vzconvert deduplicated, desk added from active snapshot, games skipped (no activity), partner kept
  assert.equal(merged.length, 3);
  assert.equal(merged.filter((a) => a.appDomain === 'convert.vz.gay').length, 1);
  assert.equal(merged.some((a) => a.appDomain === 'desk.vz.gay'), true);
  assert.equal(merged.some((a) => a.appDomain === 'games.vz.gay'), false);
  assert.equal(merged[merged.length - 1].appCategory, 'third_party');
});
