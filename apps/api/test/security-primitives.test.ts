import test from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import {
  encryptSecret,
  decryptSecret,
  encryptPassword,
  decryptPassword,
} from '../src/common/utils/crypto.util.ts';
import { hashPassword, verifyPassword } from '../src/common/utils/password.util.ts';
import {
  renderEmailTemplate,
  appendUnsubscribeFooter,
  isEmailBlocklisted,
} from '../src/common/utils/email-renderer.util.ts';
import { getWorkerHeaders } from '../src/common/utils/worker-client.util.ts';

test('crypto.util requires 32-byte base64 ENCRYPTION_KEY and roundtrips AES-256-GCM secrets', () => {
  delete process.env.ENCRYPTION_KEY;
  assert.throws(() => encryptSecret('smtp-secret'), /ENCRYPTION_KEY is missing/);

  process.env.ENCRYPTION_KEY = Buffer.alloc(16, 1).toString('base64');
  assert.throws(() => encryptSecret('smtp-secret'), /32 bytes/);

  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
  const enc = encryptSecret('super-secret-smtp-pass');
  assert.notEqual(enc.encryptedPayload, 'super-secret-smtp-pass');
  assert.equal(decryptSecret(enc.encryptedPayload, enc.iv, enc.authTag), 'super-secret-smtp-pass');

  // Tampered authTag must fail authentication
  const badTag = Buffer.alloc(16, 0).toString('base64');
  assert.throws(() => decryptSecret(enc.encryptedPayload, enc.iv, badTag));

  const legacy = encryptPassword('legacy-pass');
  assert.equal(decryptPassword(legacy), 'legacy-pass');
});

test('password.util hashes with random salt and verifies timing-safely', () => {
  const hash1 = hashPassword('StrongPass!123');
  const hash2 = hashPassword('StrongPass!123');
  assert.notEqual(hash1, hash2);
  assert.equal(verifyPassword('StrongPass!123', hash1), true);
  assert.equal(verifyPassword('WrongPass', hash1), false);
});

test('email-renderer escapes HTML in variables, appends unsubscribe footer, and checks blocklist', () => {
  const rendered = renderEmailTemplate('Hi {{businessName}}!', {
    businessName: '<script>alert("xss")</script>',
  });
  assert.equal(rendered.html.includes('<script>'), false);
  assert.equal(rendered.html.includes('&lt;script&gt;'), true);

  const withUnsub = appendUnsubscribeFooter(
    rendered.html,
    rendered.text,
    'https://api.example.com/api/public/unsubscribe?token=opaque123',
  );
  assert.equal(withUnsub.html.includes('/api/public/unsubscribe?token=opaque123'), true);
  assert.equal(withUnsub.text.includes('/api/public/unsubscribe?token=opaque123'), true);

  const suppressed = [
    { email: 'blocked@acme.com', normalizedEmail: 'blocked@acme.com' },
    { email: '@competitor.io', normalizedEmail: '@competitor.io' },
  ];
  assert.equal(isEmailBlocklisted('BLOCKED@ACME.COM', suppressed), true);
  assert.equal(isEmailBlocklisted('alice@sub.competitor.io', suppressed), true);
  assert.equal(isEmailBlocklisted('ok@prospect.com', suppressed), false);
});

test('worker-client requires INTERNAL_WORKER_SECRET and returns X-Worker-Secret header', () => {
  delete process.env.INTERNAL_WORKER_SECRET;
  assert.throws(() => getWorkerHeaders(), /INTERNAL_WORKER_SECRET/);

  const secret = crypto.randomBytes(16).toString('hex');
  process.env.INTERNAL_WORKER_SECRET = secret;
  assert.deepEqual(getWorkerHeaders(), { 'X-Worker-Secret': secret });
});
