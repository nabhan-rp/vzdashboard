import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBillingUpdatedEmail,
  buildNotificationEmail,
  buildTestNotificationEmail,
  escapeEmailHtml,
  isValidNotificationRecipient,
  resolveNotificationSender,
} from './emailNotifications';

test('resolveNotificationSender maps all categories to verified *@noreply.vz.gay senders and blocks external spoofing', () => {
  assert.equal(resolveNotificationSender('security'), 'security@noreply.vz.gay');
  assert.equal(resolveNotificationSender('info'), 'info@noreply.vz.gay');
  assert.equal(resolveNotificationSender('billing'), 'billing@noreply.vz.gay');
  assert.equal(resolveNotificationSender('privacy'), 'privacy@noreply.vz.gay');
  assert.equal(resolveNotificationSender('account'), 'account@noreply.vz.gay');

  // Custom verified subdomain overrides are permitted
  assert.equal(
    resolveNotificationSender('info', { MAIL_FROM_INFO: 'alerts@noreply.vz.gay' }),
    'alerts@noreply.vz.gay'
  );

  // External or apex/user domains are strictly rejected and fall back safely
  assert.equal(
    resolveNotificationSender('security', { MAIL_FROM_SECURITY: 'evil@attacker.example' }),
    'security@noreply.vz.gay'
  );
  assert.equal(
    resolveNotificationSender('billing', { MAIL_FROM_BILLING: 'admin@vz.gay' }),
    'billing@noreply.vz.gay'
  );
  assert.equal(
    resolveNotificationSender('info', { MAIL_FROM_INFO: 'user@imy.li' }),
    'info@noreply.vz.gay'
  );
});

test('isValidNotificationRecipient rejects CRLF header injection and malformed emails', () => {
  assert.equal(isValidNotificationRecipient('user@gmail.com'), true);
  assert.equal(isValidNotificationRecipient('user+tag@sub.example.co.id'), true);
  assert.equal(isValidNotificationRecipient('user@gmail.com\r\nBcc: attacker@evil.com'), false);
  assert.equal(isValidNotificationRecipient('not-an-email'), false);
  assert.equal(isValidNotificationRecipient(''), false);
});

test('buildNotificationEmail escapes HTML payloads and blocks non-vz.gay CTA URLs', () => {
  const msg = buildNotificationEmail({
    category: 'security',
    to: 'nadia@gmail.com',
    locale: 'id',
    displayName: '<script>alert(1)</script>',
    username: 'nadia',
    titleId: 'Kata sandi diubah\r\nBcc: evil@test.com',
    titleEn: 'Password changed',
    bodyId: 'Kata sandi akun <b>Anda</b> baru saja diubah.',
    bodyEn: 'Your password was changed.',
    details: [
      { labelId: 'Perangkat', labelEn: 'Device', value: 'Chrome "Mac" <img src=x onerror=alert(1)>' },
    ],
    ctaUrl: 'https://evil.example/phish',
    ctaLabelId: 'Klik',
  });

  assert.ok(msg);
  assert.equal(msg.from, 'security@noreply.vz.gay');
  assert.equal(msg.subject.includes('\r'), false);
  assert.equal(msg.subject.includes('\n'), false);
  assert.equal(msg.html.includes('<script>'), false);
  assert.equal(msg.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(msg.html.includes('evil.example'), false);
  assert.equal(msg.html.includes('myaccount.vz.gay/?section=security'), true);
});

test('buildBillingUpdatedEmail and buildTestNotificationEmail render billing@ and info@ messages accurately', () => {
  const billingMsg = buildBillingUpdatedEmail({
    to: 'nadia@gmail.com',
    locale: 'id',
    displayName: 'Nadia Putri',
    username: 'nadia',
    companyName: 'PT VZ Nusantara',
    city: 'Bandung',
    countryCode: 'ID',
    preferredCurrency: 'IDR',
    paperlessReceiptDefault: true,
    autoRenewDefault: true,
  });

  assert.ok(billingMsg);
  assert.equal(billingMsg.from, 'billing@noreply.vz.gay');
  assert.equal(billingMsg.to, 'nadia@gmail.com');
  assert.match(billingMsg.text, /PT VZ Nusantara/);
  assert.match(billingMsg.text, /Bandung, ID/);
  assert.match(billingMsg.html, /https:\/\/myaccount\.vz\.gay\/\?section=personal/);

  const testMsg = buildTestNotificationEmail({
    category: 'info',
    to: 'nadia@gmail.com',
    locale: 'en',
    displayName: 'Nadia Putri',
    username: 'nadia',
  });

  assert.ok(testMsg);
  assert.equal(testMsg.from, 'info@noreply.vz.gay');
  assert.match(testMsg.subject, /info@noreply\.vz\.gay/);
  assert.equal(escapeEmailHtml(`a&b"c'd<e>`), 'a&amp;b&quot;c&#39;d&lt;e&gt;');
});
