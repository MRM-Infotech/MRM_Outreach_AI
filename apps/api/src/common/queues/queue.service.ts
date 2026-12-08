import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import {
  closeV11Queues,
  createBullRedisConnection,
  enqueueAgentRun as enqueueV11AgentRun,
  enqueueExportJob as enqueueV11ExportJob,
  QUEUE_NAMES as V11_QUEUE_NAMES,
} from './v11.queues';

export const QUEUE_NAMES = {
  SCRAPE_JOBS: 'scrape-jobs',
  LEAD_ENRICHMENT: 'lead-enrichment',
  EXPORT_JOBS: V11_QUEUE_NAMES.EXPORTS,
  AGENT_RUNS: V11_QUEUE_NAMES.AGENT_RUNS,
} as const;

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  private connection: IORedis | null = null;
  private readonly queues = new Map<string, Queue>();

  getConnectionOptions() {
    return {
      url: this.redisUrl,
    };
  }

  createRedisConnection(): IORedis {
    return createBullRedisConnection();
  }

  async ping(): Promise<boolean> {
    if (!this.redisUrl) return false;

    const isTls = this.redisUrl.startsWith('rediss://');
    const conn = new IORedis(this.redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      lazyConnect: true,
      ...(isTls ? { tls: { rejectUnauthorized: true } } : {}),
    });
    conn.on('error', () => undefined);
    try {
      await conn.connect();
      const pong = await Promise.race([
        conn.ping(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('REDIS_PING_TIMEOUT')), 3000),
        ),
      ]);
      return pong === 'PONG';
    } catch {
      return false;
    } finally {
      conn.disconnect();
    }
  }

  private getOrCreateConnection(): IORedis {
    if (!this.connection) {
      this.connection = this.createRedisConnection();
    }
    return this.connection;
  }

  getQueue(name: string): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, {
        connection: this.getOrCreateConnection() as any,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          removeOnComplete: 500,
          removeOnFail: 500,
        },
      });
      this.queues.set(name, queue);
    }
    return queue;
  }

  async enqueueScrapeJob(data: {
    organizationId: string;
    scrapeJobId: string;
    targetUrls: string[];
    enqueueEnrichment?: boolean;
  }) {
    const queue = this.getQueue(QUEUE_NAMES.SCRAPE_JOBS);
    return queue.add('scrape-targets', data, {
      jobId: data.scrapeJobId,
    });
  }

  async enqueueEnrichmentJob(data: {
    organizationId: string;
    leadId: string;
  }) {
    const queue = this.getQueue(QUEUE_NAMES.LEAD_ENRICHMENT);
    return queue.add('enrich-lead', data, {
      jobId: `enrich-${data.organizationId}-${data.leadId}`,
    });
  }

  async enqueueExportJob(data: {
    organizationId: string;
    exportId: string;
  }) {
    return enqueueV11ExportJob({
      workspaceId: data.organizationId,
      exportId: data.exportId,
    });
  }

  async enqueueAgentRun(data: {
    organizationId: string;
    agentRunId: string;
  }) {
    return enqueueV11AgentRun({
      workspaceId: data.organizationId,
      agentRunId: data.agentRunId,
    });
  }

  async onModuleDestroy() {
    for (const queue of this.queues.values()) {
      await queue.close().catch(() => undefined);
    }
    await closeV11Queues();
    if (this.connection) {
      await this.connection.quit().catch(() => undefined);
    }
  }
}
