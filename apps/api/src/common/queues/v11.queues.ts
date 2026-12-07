import { Queue } from 'bullmq';
import IORedis, { RedisOptions } from 'ioredis';

export const QUEUE_NAMES = {
  EXPORTS: 'mrm-v11-exports',
  AGENT_RUNS: 'mrm-v11-agent-runs',
} as const;

export interface ExportJobPayload {
  workspaceId: string;
  exportId: string;
}

export interface AgentRunJobPayload {
  workspaceId: string;
  agentRunId: string;
}

export function buildRedisOptions(overrides: RedisOptions = {}): RedisOptions {
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const isTls = redisUrl.startsWith('rediss://');

  return {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
    connectTimeout: 5000,
    ...(isTls ? { tls: { rejectUnauthorized: true } } : {}),
    retryStrategy: (times) => Math.min(times * 500, 5000),
    ...overrides,
  };
}

export function createBullRedisConnection(): IORedis {
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const connection = new IORedis(redisUrl, buildRedisOptions());
  connection.on('error', () => {
    // Prevent unhandled error crashes when Redis is offline in local/test runs
  });
  return connection;
}

// Reduces idle polling commands on Upstash free tier while keeping dev/demo jobs snappy
export const UPSTASH_FRIENDLY_WORKER_OPTS = {
  concurrency: 2,
  drainDelay: 10,
  stalledInterval: 60000,
  lockDuration: 30000,
} as const;

const queueConnection = createBullRedisConnection();

export const exportQueue = new Queue<ExportJobPayload>(QUEUE_NAMES.EXPORTS, {
  connection: queueConnection as any,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
});

export const agentRunQueue = new Queue<AgentRunJobPayload>(QUEUE_NAMES.AGENT_RUNS, {
  connection: queueConnection as any,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
});

export async function enqueueExportJob(payload: ExportJobPayload): Promise<void> {
  await exportQueue.add('generate-xlsx', payload, {
    // Idempotency: prevent duplicate queue entries for the same exportId
    jobId: `export_${payload.exportId}`,
  });
}

export async function enqueueAgentRun(payload: AgentRunJobPayload): Promise<void> {
  await agentRunQueue.add('execute-approved-plan', payload, {
    jobId: `agent_run_${payload.agentRunId}`,
  });
}

export async function closeV11Queues(): Promise<void> {
  await exportQueue.close().catch(() => undefined);
  await agentRunQueue.close().catch(() => undefined);
  await queueConnection.quit().catch(() => undefined);
}
