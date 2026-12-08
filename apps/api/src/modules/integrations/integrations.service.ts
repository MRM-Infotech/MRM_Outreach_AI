import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { decryptSecret, encryptSecret } from '../../common/utils/crypto.util';

export const ALLOWED_SECRET_KEYS = [
  'GEMINI_API_KEY',
  'SERPER_API_KEY',
  'GOOGLE_PLACES_API_KEY',
  'GOOGLE_SHEETS_WEBHOOK_URL',
] as const;

export type AllowedSecretKey = (typeof ALLOWED_SECRET_KEYS)[number];

@Injectable()
export class IntegrationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listMaskedSecrets(organizationId: string) {
    const saved = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.workspaceSecret.findMany({
        where: { organizationId },
        select: { keyName: true, last4: true, updatedAt: true },
      }),
    );

    const map = new Map(saved.map((s) => [s.keyName, s]));
    return ALLOWED_SECRET_KEYS.map((keyName) => {
      const dbRec = map.get(keyName);
      const envVal = process.env[keyName]?.trim();
      return {
        keyName,
        configured: Boolean(dbRec || envVal),
        source: dbRec ? 'vault' : envVal ? 'env' : 'none',
        masked: dbRec ? `••••${dbRec.last4}` : envVal ? `••••${envVal.slice(-4)}` : null,
        updatedAt: dbRec?.updatedAt?.toISOString() ?? null,
      };
    });
  }

  async upsertSecret(organizationId: string, keyName: string, rawValue: string) {
    if (!ALLOWED_SECRET_KEYS.includes(keyName as AllowedSecretKey)) {
      throw new BadRequestException(`Unsupported secret key: ${keyName}`);
    }
    const clean = rawValue.trim();
    if (clean.length < 8) {
      throw new BadRequestException('Secret value is too short.');
    }

    const enc = encryptSecret(clean);
    const last4 = clean.slice(-4);

    await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.workspaceSecret.upsert({
        where: { organizationId_keyName: { organizationId, keyName } },
        update: {
          encryptedPayload: enc.encryptedPayload,
          iv: enc.iv,
          authTag: enc.authTag,
          last4,
        },
        create: {
          organizationId,
          keyName,
          encryptedPayload: enc.encryptedPayload,
          iv: enc.iv,
          authTag: enc.authTag,
          last4,
        },
      }),
    );

    return { saved: true, keyName, masked: `••••${last4}` };
  }

  async resolveSecret(organizationId: string, keyName: AllowedSecretKey): Promise<string | null> {
    const rec = await this.prisma
      .withWorkspace(organizationId, (tx) =>
        tx.workspaceSecret.findUnique({
          where: { organizationId_keyName: { organizationId, keyName } },
        }),
      )
      .catch(() => null);

    if (rec) {
      try {
        return decryptSecret(rec.encryptedPayload, rec.iv, rec.authTag);
      } catch {
        // fallback to process.env if ENCRYPTION_KEY rotated
      }
    }
    return process.env[keyName]?.trim() || null;
  }

  async testSecret(organizationId: string, keyName: AllowedSecretKey) {
    const val = await this.resolveSecret(organizationId, keyName);
    if (!val) return { ok: false, message: `${keyName} is not configured.` };

    try {
      if (keyName === 'SERPER_API_KEY') {
        const res = await fetch('https://google.serper.dev/maps', {
          method: 'POST',
          headers: { 'X-API-KEY': val, 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: 'coffee shop Sylhet', num: 1 }),
        });
        return {
          ok: res.ok,
          message: res.ok ? 'Serper.dev API connected!' : `Serper returned HTTP ${res.status}`,
        };
      }
      if (keyName === 'GEMINI_API_KEY') {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(val)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with OK' }] }] }),
          },
        );
        return {
          ok: res.ok,
          message: res.ok ? 'Gemini API connected!' : `Gemini returned HTTP ${res.status}`,
        };
      }
      if (keyName === 'GOOGLE_SHEETS_WEBHOOK_URL') {
        const parsed = new URL(val);
        return {
          ok: parsed.protocol === 'https:',
          message:
            parsed.protocol === 'https:'
              ? 'Valid HTTPS Google Sheets Webhook URL saved.'
              : 'Must be HTTPS.',
        };
      }
      return { ok: true, message: `${keyName} is present and ready.` };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Connection test failed.' };
    }
  }
}
