import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { appLogger } from '../common/logging/logger';
import {
  withEmailTrackingId,
  withSesMessageId,
  withUnsubscribeTokenHash,
  withUser,
  withWorkspace,
} from './tenant-prisma';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    try {
      await this.$connect();
    } catch (err) {
      appLogger.warn(
        { errName: err instanceof Error ? err.name : 'UnknownError' },
        'Initial PostgreSQL connection failed; API started in degraded readiness mode (check /readyz)',
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  withWorkspace<T>(
    workspaceId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withWorkspace(this, workspaceId, fn);
  }

  withUser<T>(
    userId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withUser(this, userId, fn);
  }

  withUnsubscribeTokenHash<T>(
    tokenHash: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withUnsubscribeTokenHash(this, tokenHash, fn);
  }

  withSesMessageId<T>(
    providerMessageId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withSesMessageId(this, providerMessageId, fn);
  }

  withEmailTrackingId<T>(
    trackingId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withEmailTrackingId(this, trackingId, fn);
  }
}
