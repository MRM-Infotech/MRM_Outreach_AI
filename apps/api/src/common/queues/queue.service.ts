import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

export const QUEUE_NAMES = {
  SCRAPE_JOBS: 'scrape-jobs',
  LEAD_ENRICHMENT: 'lead-enrichment',
  EXPORT_JOBS: 'export-jobs',
  AGENT_RUNS: 'agent-runs',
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
    const client = new IORedis(this.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    client.on('error', (err) => {
      this.logger.warn(`Redis connection error: ${err?.message || 'unknown'}`);
    });
    return client;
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
    const queue = this.getQueue(QUEUE_NAMES.EXPORT_JOBS);
    return queue.add('export-xlsx', data, {
      jobId: `export-${data.exportId}`,
    });
  }

  async enqueueAgentRun(data: {
    organizationId: string;
    agentRunId: string;
  }) {
    const queue = this.getQueue(QUEUE_NAMES.AGENT_RUNS);
    return queue.add('execute-agent-run', data, {
      jobId: `agent-${data.agentRunId}`,
    });
  }

  async onModuleDestroy() {
    for (const queue of this.queues.values()) {
      await queue.close().catch(() => undefined);
    }
    if (this.connection) {
      await this.connection.quit().catch(() => undefined);
    }
  }
}
