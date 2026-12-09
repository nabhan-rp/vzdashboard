import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_MAX_BYTES,
  buildAccountsAuthorizeUrl,
  canClaimPublicSlug,
  canUnlinkSocialProvider,
  detectAvatarMimeAndValidate,
  generatePkceVerifier,
  sanitizePublicUrl,
  searchDashboardActions,
  validateBillingProfile,
  validatePublicSlug,
} from './dashboardCore';
import { verifyPkceS256 } from './authCore';

test('public profile slug validation enforces format and blocks reserved handles', () => {
  assert.equal(validatePublicSlug('nadia.putri').valid, true);
  assert.equal(validatePublicSlug('@Nadia-Putri').normalized, 'nadia-putri');
  assert.equal(validatePublicSlug('admin').reason, 'RESERVED');
  assert.equal(validatePublicSlug('myaccount').reason, 'RESERVED');
  assert.equal(validatePublicSlug('support').reason, 'RESERVED');
  assert.equal(validatePublicSlug('ab').reason, 'TOO_SHORT');
  assert.equal(validatePublicSlug('-bad').reason, 'EDGE_SEPARATOR');
  assert.equal(validatePublicSlug('a__b').reason, 'CONSECUTIVE_SEPARATOR');
});

test('public profile slug tombstone policy blocks hijacking active and retired slugs', () => {
  const ownSame = canClaimPublicSlug({
    candidateSlug: 'nadia.putri',
    actorSub: 'vzu_1',
    currentSlug: 'nadia.putri',
  });
  assert.equal(ownSame.allowed, true);

  const takenByOther = canClaimPublicSlug({
    candidateSlug: 'budi.santoso',
    actorSub: 'vzu_1',
    currentSlug: 'nadia.putri',
    existingActiveOwnerSub: 'vzu_2',
  });
  assert.equal(takenByOther.allowed, false);
  assert.equal(takenByOther.reason, 'SLUG_TAKEN');

  const retiredTombstone = canClaimPublicSlug({
    candidateSlug: 'old.handle',
    actorSub: 'vzu_2',
    currentSlug: 'budi.santoso',
    tombstone: {
      slug: 'old.handle',
      ownerSub: 'vzu_1',
      replacedBySlug: 'nadia.putri',
      reason: 'renamed',
      retiredAt: '2026-12-01T00:00:00Z',
    },
  });
  assert.equal(retiredTombstone.allowed, false);
  assert.equal(retiredTombstone.reason, 'SLUG_RETIRED');
});

test('public URL sanitizer allows http/https and blocks javascript/data schemes', () => {
  assert.equal(sanitizePublicUrl('https://vz.gay').valid, true);
  assert.equal(sanitizePublicUrl('example.com/portfolio').url, 'https://example.com/portfolio');
  assert.equal(sanitizePublicUrl('').valid, true);
  assert.equal(sanitizePublicUrl('javascript:alert(1)').valid, false);
  assert.equal(sanitizePublicUrl('data:text/html,<script>alert(1)</script>').valid, false);
});

test('WHMCS / domain registrar billing profile validator normalizes Indonesian phones and checks required fields', () => {
  const bad = validateBillingProfile({
    addressLine1: 'Jl',
    city: '',
    postalCode: '!',
    billingPhone: '123',
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.addressLine1, 'BILLING_ADDRESS_REQUIRED');
  assert.equal(bad.errors.city, 'BILLING_CITY_REQUIRED');
  assert.equal(bad.errors.postalCode, 'BILLING_POSTAL_INVALID');
  assert.equal(bad.errors.billingPhone, 'INVALID_PHONE');

  const ok = validateBillingProfile({
    companyName: 'Kreasi Nusantara Studio',
    addressLine1: 'Jl. Asia Afrika No. 45',
    city: 'Bandung',
    stateProvince: 'Jawa Barat',
    postalCode: '40111',
    countryCode: 'id',
    billingPhone: '0812-3456-7890',
    preferredCurrency: 'IDR',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized.countryCode, 'ID');
  assert.equal(ok.sanitized.billingPhone, '+6281234567890');
});

test('avatar magic-byte validator accepts PNG/JPEG/WebP/AVIF and rejects SVG/HTML/oversized payloads', () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.deepEqual(detectAvatarMimeAndValidate(pngBytes), { valid: true, mime: 'image/png' });

  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(detectAvatarMimeAndValidate(jpgBytes), { valid: true, mime: 'image/jpeg' });

  const webpBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.deepEqual(detectAvatarMimeAndValidate(webpBytes), { valid: true, mime: 'image/webp' });

  const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(detectAvatarMimeAndValidate(svgBytes).valid, false);
  assert.equal(detectAvatarMimeAndValidate(svgBytes).reason, 'AVATAR_UNSUPPORTED_FORMAT');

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
      passwordEnabled: true,
      primaryEmailVerified: true,
      passkeyCount: 0,
      linkedSocialCount: 1,
    }).allowed,
    true
  );
});

test('OIDC PKCE authorize URL builder generates valid S256 challenge for accounts.vz.gay', async () => {
  const verifier = generatePkceVerifier(64);
  const urlStr = await buildAccountsAuthorizeUrl({
    accountsOrigin: 'https://accounts.vz.gay',
    clientId: 'vzmyaccount',
    redirectUri: 'https://myaccount.vz.gay/auth/callback',
    state: 'st_999',
    codeVerifier: verifier,
    nonce: 'nc_123',
  });
  const parsed = new URL(urlStr);
  assert.equal(parsed.origin, 'https://accounts.vz.gay');
  assert.equal(parsed.pathname, '/oauth/authorize');
  assert.equal(parsed.searchParams.get('client_id'), 'vzmyaccount');
  assert.equal(parsed.searchParams.get('code_challenge_method'), 'S256');
  const challenge = parsed.searchParams.get('code_challenge') ?? '';
  assert.equal(await verifyPkceS256(verifier, challenge), true);
});

test('dashboard search finds settings across Indonesian and English keywords', () => {
  assert.ok(searchDashboardActions('whmcs').some((x) => x.section === 'personal'));
  assert.ok(searchDashboardActions('passkey').some((x) => x.section === 'security'));
  assert.ok(searchDashboardActions('slug').some((x) => x.section === 'privacy'));
  assert.equal(searchDashboardActions('   ').length, 0);
});
