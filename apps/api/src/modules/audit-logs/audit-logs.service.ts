import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const SENSITIVE_KEYS = new Set([
  'token',
  'accesstoken',
  'refreshtoken',
  'rawtoken',
  'password',
  'passwordhash',
  'passwordencrypted',
  'secret',
  'apikey',
  'authtag',
  'encryptedpayload',
  'authorization',
  'cookie',
  'x-worker-secret',
]);

function sanitizeMetadata(input: unknown, depth = 0): Prisma.InputJsonValue | undefined {
  if (input === null || input === undefined) return undefined;
  if (depth > 4) return '[TRUNCATED]';
  if (typeof input === 'string' || typeof input === 'number' || typeof input === 'boolean') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.slice(0, 50).map((item) => sanitizeMetadata(item, depth + 1) ?? null);
  }
  if (typeof input === 'object') {
    const result: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, val] of Object.entries(input)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        continue;
      }
      const cleaned = sanitizeMetadata(val, depth + 1);
      if (cleaned !== undefined) {
        result[key] = cleaned;
      }
    }
    return result;
  }
  return String(input);
}

export interface RecordAuditLogInput {
  organizationId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditLogInput): Promise<void> {
    try {
      const safeMetadata = sanitizeMetadata(input.metadata);
      await this.prisma.withWorkspace(input.organizationId, (tx) =>
        tx.auditLog.create({
          data: {
            organizationId: input.organizationId,
            userId: input.userId || null,
            action: input.action,
            entityType: input.entityType,
            entityId: input.entityId,
            metadata: safeMetadata,
            ipAddress: input.ipAddress || null,
          },
        }),
      );
    } catch (err: any) {
      this.logger.warn(`Failed to write AuditLog (${input.action}): ${err?.name || 'Error'}`);
    }
  }

  async findAll(organizationId: string, limit = 50) {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    return this.prisma.withWorkspace(organizationId, (tx) =>
      tx.auditLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: cappedLimit,
      }),
    );
  }
}
