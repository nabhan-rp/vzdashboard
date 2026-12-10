import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VZ_ECOSYSTEM_OAUTH_CLIENTS,
  buildTotpOtpauthUri,
  derivePkceChallengeS256,
  evaluateLogin2faPolicy,
  evaluatePasswordStrength,
  generateBase32Secret,
  generateRecoveryPhrase,
  generateTotpCode,
  generateUsernameSuggestions,
  isValidExternalEmail,
  validateBirthDate,
  validateOAuthRedirect,
  validatePhoneNumber,
  validateUsername,
  verifyPkceS256,
  verifyRecoveryPhraseWords,
  verifyTotpCode,
} from './authCore';

test('username validation enforces rules and blocks vzaccounts reserved & anti-abuse handles', () => {
  assert.equal(validateUsername('nadia.putri').valid, true);
  assert.equal(validateUsername('nadia.putri').vzMail, 'nadia.putri@imy.li');

  // Infrastructure, DNS, RFC email, and admin/auth terms
  for (const handle of ['admin', 'postmaster', 'support', 'cname', 'dmarc', 'ns1', 'www2', 'api-internal', 'my.admin']) {
    const res = validateUsername(handle);
    assert.equal(res.valid, false, `${handle} must be rejected`);
    assert.equal(res.reason, 'RESERVED', `${handle} must fail with RESERVED`);
  }
  assert.equal(validateUsername('xn--phish').valid, false);

  // VZ ecosystem & founder handles (including punctuation variants)
  for (const handle of ['vz.official', 'vz_mail', 'wisatamasalalu', 'nabhan.rp', 'nabhan_rafli']) {
    assert.equal(validateUsername(handle).reason, 'RESERVED', `${handle} must be RESERVED`);
  }

  // Government/BUMN, public figures, banks/fintech/brands, illegal/gambling/phishing/numeric-only
  for (const handle of [
    'kemenkeu',
    'polri.id',
    'bpjs_resmi',
    'dpr-ri',
    'jokowi_id',
    'prabowo.official',
    'soekarno',
    'bca.resmi',
    'brimo_id',
    'dana-pay',
    'google.support',
    'whatsapp_id',
    'slotgacor88',
    'judol2026',
    'login.user',
    'verify_akun',
    '123456',
  ]) {
    assert.equal(validateUsername(handle).reason, 'RESERVED', `${handle} must be RESERVED`);
  }

  // Format constraints
  assert.equal(validateUsername('ab').reason, 'TOO_SHORT');
  assert.equal(validateUsername('.bad').reason, 'EDGE_SEPARATOR');
  assert.equal(validateUsername('a..b').reason, 'CONSECUTIVE_SEPARATOR');
});

test('external email validation requires pre-existing non-@imy.li email', () => {
  assert.equal(isValidExternalEmail('budi@gmail.com').valid, true);
  assert.equal(isValidExternalEmail('budi@imy.li').valid, false);
  assert.equal(isValidExternalEmail('budi@imy.li').reason, 'VZ_MAIL_NOT_ALLOWED');
  assert.equal(isValidExternalEmail('not-an-email').reason, 'INVALID_FORMAT');
});

test('username suggestions generate clean valid candidates', () => {
  const suggestions = generateUsernameSuggestions('Nadia', 'Putri', 'Santoso');
  assert.ok(suggestions.length >= 2);
  for (const s of suggestions) {
    assert.equal(validateUsername(s).valid, true);
  }
});

test('birth date validation rejects impossible dates, future dates, and underage users', () => {
  const ref = new Date('2026-12-08T00:00:00Z');
  assert.equal(validateBirthDate(15, 8, 2000, ref).valid, true);
  assert.equal(validateBirthDate(15, 8, 2000, ref).isoDate, '2000-08-15');
  assert.equal(validateBirthDate(31, 2, 2000, ref).reason, 'INVALID_DATE');
  assert.equal(validateBirthDate(1, 1, 2028, ref).reason, 'FUTURE_DATE');
  assert.equal(validateBirthDate(1, 1, 2020, ref).reason, 'TOO_YOUNG');
});

test('password strength evaluator classifies weak and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('abc').valid, false);
  assert.equal(evaluatePasswordStrength('password').valid, false);
  const strong = evaluatePasswordStrength('KopiPagi#2026');
  assert.equal(strong.valid, true);
  assert.equal(strong.level, 'strong');
});

test('login 2FA policy: passwordless ALWAYS skips 2FA, password enforces 2FA when enabled', () => {
  const passwordless = evaluateLogin2faPolicy({
    authMethod: 'passwordless_email',
    enabled2faMethods: ['totp', 'recovery_phrase', 'phone_otp'],
  });
  assert.equal(passwordless.requires2fa, false);
  assert.equal(passwordless.reason, 'PASSWORDLESS_SKIPS_2FA');

  const passkey = evaluateLogin2faPolicy({
    authMethod: 'passwordless_passkey',
    enabled2faMethods: ['totp'],
  });
  assert.equal(passkey.requires2fa, false);

  const pwWith2fa = evaluateLogin2faPolicy({
    authMethod: 'password',
    enabled2faMethods: ['totp', 'recovery_email'],
  });
  assert.equal(pwWith2fa.requires2fa, true);
  assert.deepEqual(pwWith2fa.availableMethods, ['totp', 'recovery_email']);

  const pwNo2fa = evaluateLogin2faPolicy({
    authMethod: 'password',
    enabled2faMethods: [],
  });
  assert.equal(pwNo2fa.requires2fa, false);
});

test('RFC 6238 TOTP code generation and verification work accurately', async () => {
  const secret = generateBase32Secret(20);
  const now = 1765248000000;
  const code = await generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(await verifyTotpCode(secret, code, now), true);
  assert.equal(await verifyTotpCode(secret, code, now + 29_000), true);
  assert.equal(await verifyTotpCode(secret, '000000', now + 120_000), false);

  const uri = buildTotpOtpauthUri({ accountLabel: 'nadia@imy.li', secret });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(`secret=${secret}`));
});

test('12-word recovery phrase generates 12 unique words and verifies selected indices', () => {
  const words = generateRecoveryPhrase();
  assert.equal(words.length, 12);
  assert.equal(new Set(words).size, 12);

  const valid = verifyRecoveryPhraseWords(words, [
    { index: 0, word: words[0] },
    { index: 5, word: words[5].toUpperCase() },
    { index: 11, word: ` ${words[11]} ` },
  ]);
  assert.equal(valid, true);

  const invalid = verifyRecoveryPhraseWords(words, [{ index: 0, word: 'salah' }]);
  assert.equal(invalid, false);
});

test('PKCE S256 derivation & OAuth redirect URI exact matching', async () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const challenge = await derivePkceChallengeS256(verifier);
  assert.equal(await verifyPkceS256(verifier, challenge), true);
  assert.equal(await verifyPkceS256('wrong-verifier-length-xxxxxxxxxxxxxxxxxxxxxxxxxxx', challenge), false);

  const ok = validateOAuthRedirect(
    'vzmail',
    'https://mail.vz.gay/auth/callback',
    VZ_ECOSYSTEM_OAUTH_CLIENTS
  );
  assert.equal(ok.valid, true);
  assert.equal(ok.client?.name, 'VZ Mail');

  const openRedirect = validateOAuthRedirect(
    'vzmail',
    'https://evil.example.com/callback',
    VZ_ECOSYSTEM_OAUTH_CLIENTS
  );
  assert.equal(openRedirect.valid, false);
  assert.equal(openRedirect.reason, 'REDIRECT_URI_MISMATCH');
});

test('phone number normalization converts Indonesian 08xx to +628xx', () => {
  const idPhone = validatePhoneNumber('0812-3456-7890');
  assert.equal(idPhone.valid, true);
  assert.equal(idPhone.normalized, '+6281234567890');
  assert.equal(validatePhoneNumber('123').valid, false);
});

