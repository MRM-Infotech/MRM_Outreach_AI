import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { closeV11Queues } from '../common/queues/v11.queues';
import { startV11Workers, stopV11Workers } from './v11.workers';

@Injectable()
export class V11WorkerLifecycle
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(V11WorkerLifecycle.name);
  private shutdownFn: (() => Promise<void>) | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    if (process.env.DISABLE_EMBEDDED_WORKERS === 'true') {
      this.logger.log('Embedded BullMQ v1.1 workers disabled via env flag.');
      return;
    }

    startV11Workers(this.prisma);
    this.shutdownFn = async () => {
      await stopV11Workers();
      await closeV11Queues();
    };
    this.logger.log(
      'BullMQ v1.1 workers started (queues: mrm-v11-exports, mrm-v11-agent-runs).',
    );
  }

  async onApplicationShutdown(signal?: string) {
    if (!this.shutdownFn) return;
    this.logger.log(`Closing BullMQ v1.1 workers (signal: ${signal ?? 'shutdown'})...`);
    await this.shutdownFn();
    this.shutdownFn = null;
  }
}
