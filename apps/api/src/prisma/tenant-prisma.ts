import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Runs a Prisma callback inside a transaction with transaction-local
 * PostgreSQL RLS context (`set_config(..., true)`) for Neon PgBouncer compatibility.
 */
const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export async function withWorkspace<T>(
  prisma: PrismaClient,
  workspaceId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (!workspaceId) {
    throw new Error('workspaceId is required for tenant-scoped database transaction');
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`;
    return fn(tx);
  }, TX_OPTIONS);
}

export async function withUser<T>(
  prisma: PrismaClient,
  userId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (!userId) {
    throw new Error('userId is required for user-scoped database transaction');
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
    return fn(tx);
  }, TX_OPTIONS);
}

export async function withUnsubscribeTokenHash<T>(
  prisma: PrismaClient,
  tokenHash: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.unsubscribe_token_hash', ${tokenHash}, true)`;
    return fn(tx);
  });
}

export async function withSesMessageId<T>(
  prisma: PrismaClient,
  providerMessageId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.ses_message_id', ${providerMessageId}, true)`;
    return fn(tx);
  });
}

export async function withEmailTrackingId<T>(
  prisma: PrismaClient,
  trackingId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.email_tracking_id', ${trackingId}, true)`;
    return fn(tx);
  });
}
