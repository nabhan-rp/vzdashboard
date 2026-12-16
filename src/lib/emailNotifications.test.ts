import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBillingUpdatedEmail,
  buildNotificationEmail,
  buildPreviewNotificationEmail,
  buildTestNotificationEmail,
  createUnsubscribeToken,
  escapeEmailHtml,
  isValidNotificationRecipient,
  renderUnsubscribeHtmlPage,
  resolveNotificationSender,
  resolveNotificationSenderName,
  validateEmailAttachments,
  verifyUnsubscribeToken,
} from './emailNotifications';

test('resolveNotificationSender maps all 8 channels to verified *@noreply.vz.gay senders and blocks spoofing', () => {
  assert.equal(resolveNotificationSender('security'), 'security@noreply.vz.gay');
  assert.equal(resolveNotificationSender('info'), 'info@noreply.vz.gay');
  assert.equal(resolveNotificationSender('billing'), 'billing@noreply.vz.gay');
  assert.equal(resolveNotificationSender('privacy'), 'privacy@noreply.vz.gay');
  assert.equal(resolveNotificationSender('account'), 'account@noreply.vz.gay');
  assert.equal(resolveNotificationSender('promo'), 'promo@noreply.vz.gay');
  assert.equal(resolveNotificationSender('news'), 'news@noreply.vz.gay');
  assert.equal(resolveNotificationSender('community'), 'community@noreply.vz.gay');

  // Localized display names follow account locale
  assert.equal(resolveNotificationSenderName('security', 'id'), 'Keamanan Akun VZ');
  assert.equal(resolveNotificationSenderName('security', 'en'), 'VZ Account Security');
  assert.equal(resolveNotificationSenderName('billing', 'id'), 'Penagihan VZ Pay');
  assert.equal(resolveNotificationSenderName('billing', 'en'), 'VZ Billing');
  assert.equal(resolveNotificationSenderName('promo', 'id'), 'Promo & Penawaran VZ');
  assert.equal(resolveNotificationSenderName('news', 'en'), 'VZ News');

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
    resolveNotificationSender('news', { MAIL_FROM_NEWS: 'user@imy.li' }),
    'news@noreply.vz.gay'
  );
});

test('isValidNotificationRecipient rejects CRLF header injection and malformed emails', () => {
  assert.equal(isValidNotificationRecipient('user@gmail.com'), true);
  assert.equal(isValidNotificationRecipient('user+tag@sub.example.co.id'), true);
  assert.equal(isValidNotificationRecipient('user@gmail.com\r\nBcc: attacker@evil.com'), false);
  assert.equal(isValidNotificationRecipient('not-an-email'), false);
  assert.equal(isValidNotificationRecipient(''), false);
});

test('buildNotificationEmail renders localized sender name, flexible subject, dark mode CSS, credit footer, and escapes XSS', () => {
  const msg = buildNotificationEmail({
    category: 'security',
    to: 'nadia@gmail.com',
    locale: 'id',
    displayName: '<script>alert(1)</script>',
    username: 'nadia',
    subjectId: 'Peringatan keamanan khusus: Kata sandi diubah\r\nBcc: evil@test.com',
    titleId: 'Kata sandi Akun VZ Anda baru diubah',
    titleEn: 'Password changed',
    preheaderId: 'Ringkasan pratinjau aman untuk kotak masuk.',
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
  assert.equal(msg.fromName, 'Keamanan Akun VZ');
  assert.equal(msg.replyTo, 'support@vz.gay');
  assert.equal(msg.subject.startsWith('Peringatan keamanan khusus:'), true);
  assert.equal(msg.subject.includes('\r'), false);
  assert.equal(msg.subject.includes('\n'), false);
  assert.equal(msg.html.includes('<script>'), false);
  assert.equal(msg.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(msg.html.includes('evil.example'), false);
  assert.equal(msg.html.includes('prefers-color-scheme: dark'), true);
  assert.equal(msg.html.includes('VZ Ecosystem'), true);
  assert.equal(msg.html.includes('myaccount.vz.gay/?section=security'), true);
  assert.equal(msg.headers['List-Unsubscribe'], undefined);
});

test('optional promo & news channels include RFC 8058 List-Unsubscribe headers and footer link', () => {
  const unsubUrl = 'https://myaccount.vz.gay/api/notifications/unsubscribe?token=abc.def';
  const msg = buildNotificationEmail({
    category: 'news',
    to: 'nadia@gmail.com',
    locale: 'en',
    displayName: 'Nadia',
    username: 'nadia',
    titleId: 'Berita VZ',
    titleEn: 'VZ Monthly Release Notes',
    bodyId: 'Ringkasan pembaruan.',
    bodyEn: 'Check out the latest improvements across vz.gay.',
    ctaUrl: 'https://www.vz.gay',
    ctaLabelEn: 'Explore Updates',
    unsubscribeUrl: unsubUrl,
  });

  assert.ok(msg);
  assert.equal(msg.from, 'news@noreply.vz.gay');
  assert.equal(msg.fromName, 'VZ News');
  assert.equal(msg.headers['List-Unsubscribe'], `<${unsubUrl}>`);
  assert.equal(msg.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.match(msg.html, /Unsubscribe/);
  assert.match(msg.text, /Unsubscribe from this channel/);
});

test('validateEmailAttachments enforces allowlisted MIME types, safe filenames, count, and size caps', () => {
  const samplePdfB64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n').toString('base64');

  const ok = validateEmailAttachments([
    {
      filename: '../../Faktur VZ Pay #1208.pdf',
      contentType: 'application/pdf',
      contentBase64: samplePdfB64,
    },
  ]);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.attachments.length, 1);
    assert.equal(ok.attachments[0].filename, 'Faktur-VZ-Pay-#1208.pdf');
    assert.equal(ok.attachments[0].contentType, 'application/pdf');
    assert.ok(ok.attachments[0].sizeBytes > 10);
  }

  const badMime = validateEmailAttachments([
    {
      filename: 'payload.exe',
      contentType: 'application/x-msdownload',
      contentBase64: samplePdfB64,
    },
  ]);
  assert.equal(badMime.ok, false);
  if (!badMime.ok) assert.equal(badMime.error, 'ATTACHMENT_TYPE_NOT_ALLOWED');

  const tooMany = validateEmailAttachments([
    { filename: 'a.pdf', contentType: 'application/pdf', contentBase64: samplePdfB64 },
    { filename: 'b.pdf', contentType: 'application/pdf', contentBase64: samplePdfB64 },
    { filename: 'c.pdf', contentType: 'application/pdf', contentBase64: samplePdfB64 },
    { filename: 'd.pdf', contentType: 'application/pdf', contentBase64: samplePdfB64 },
  ]);
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'TOO_MANY_ATTACHMENTS');
});

test('signed HMAC unsubscribe tokens round-trip, reject tampering, and enforce expiration', async () => {
  const secret = 'test-signing-secret-vz-2026';
  const now = 1_790_000_000_000;
  const token = await createUnsubscribeToken({
    ownerSub: 'vzu_123456',
    category: 'promo',
    secret,
    expiresInSeconds: 3600,
    nowMs: now,
  });

  const valid = await verifyUnsubscribeToken({ token, secret, nowMs: now + 60_000 });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.ownerSub, 'vzu_123456');
    assert.equal(valid.category, 'promo');
  }

  const tampered = await verifyUnsubscribeToken({
    token: `${token.slice(0, -2)}AA`,
    secret,
    nowMs: now + 60_000,
  });
  assert.equal(tampered.valid, false);

  const expired = await verifyUnsubscribeToken({
    token,
    secret,
    nowMs: now + 4_000_000,
  });
  assert.equal(expired.valid, false);
  if (!expired.valid) assert.equal(expired.reason, 'EXPIRED');

  const page = renderUnsubscribeHtmlPage({ locale: 'id', category: 'promo', success: true });
  assert.match(page, /Anda telah berhenti berlangganan/);
  assert.match(page, /Promo &amp; Penawaran VZ/);
});

test('buildBillingUpdatedEmail, buildTestNotificationEmail, and VZ Pay PDF preview work accurately', () => {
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
  assert.equal(billingMsg.fromName, 'Penagihan VZ Pay');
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
  assert.equal(testMsg.fromName, 'VZ Info');
  assert.match(testMsg.subject, /VZ Info/);

  const pdfPreview = buildPreviewNotificationEmail({
    category: 'billing',
    to: 'nadia@gmail.com',
    locale: 'id',
    displayName: 'Nadia Putri',
    username: 'nadia',
    previewTheme: 'dark',
  });
  assert.ok(pdfPreview);
  assert.equal(pdfPreview.attachments?.length, 1);
  assert.match(pdfPreview.html, /Faktur-VZPay-INV-2026-1208\.pdf/);
  assert.match(pdfPreview.html, /vz-force-dark/);
  assert.equal(escapeEmailHtml(`a&b"c'd<e>`), 'a&amp;b&quot;c&#39;d&lt;e&gt;');
});
