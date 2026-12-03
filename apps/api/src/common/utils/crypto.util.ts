import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export interface EncryptedSecretPayload {
  encryptedPayload: string;
  iv: string;
  authTag: string;
}

function getEncryptionKey(): Buffer {
  const rawKey = process.env.ENCRYPTION_KEY;
  if (!rawKey) {
    throw new Error('ENCRYPTION_KEY is missing in environment configuration');
  }
  const key = Buffer.from(rawKey, 'base64');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes (base64)');
  }
  return key;
}

/**
 * Encrypts a plaintext secret using AES-256-GCM and returns base64-encoded
 * payload, IV, and authTag (compatible with JSON credential storage).
 */
export function encryptSecret(plaintext: string): EncryptedSecretPayload {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  return {
    encryptedPayload: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
  };
}

/**
 * Decrypts a base64-encoded AES-256-GCM secret payload.
 */
export function decryptSecret(
  encryptedPayload: string,
  iv: string,
  authTag: string,
): string {
  const key = getEncryptionKey();
  const ivBuffer = Buffer.from(iv, 'base64');
  const tagBuffer = Buffer.from(authTag, 'base64');

  if (ivBuffer.length !== IV_LENGTH) {
    throw new Error('Invalid IV length');
  }
  if (tagBuffer.length !== TAG_LENGTH) {
    throw new Error('Invalid authTag length');
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, ivBuffer, {
    authTagLength: TAG_LENGTH,
  });
  decipher.setAuthTag(tagBuffer);

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPayload, 'base64')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

/**
 * Legacy string-packed wrapper (`ivHex:tagHex:encryptedHex`) preserved for
 * existing SmtpAccount.passwordEncrypted callers.
 */
export function encryptPassword(plainText: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  });

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Legacy string-packed decryptor (`ivHex:tagHex:encryptedHex`) preserved for
 * existing SmtpAccount.passwordEncrypted callers.
 */
export function decryptPassword(cipherText: string): string {
  const parts = cipherText.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted password format');
  }

  const [ivHex, tagHex, encryptedHex] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');

  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
    throw new Error('Invalid encrypted password metadata');
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  });
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
