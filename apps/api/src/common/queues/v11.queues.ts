import { Queue } from 'bullmq';
import IORedis from 'ioredis';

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

// BullMQ requires maxRetriesPerRequest: null
export function createBullRedisConnection(): IORedis {
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const connection = new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });
  connection.on('error', () => {
    // Prevent unhandled error crashes when Redis is offline in local/test runs
  });
  return connection;
}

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
