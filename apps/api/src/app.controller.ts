import { Controller, Get, HttpStatus, Inject, Optional, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';
import { PrismaService } from './prisma/prisma.service';
import { QueueService } from './common/queues/queue.service';
import { getWorkerUrl } from './common/utils/worker-client.util';

@Controller()
export class AppController {
  constructor(
    @Inject(AppService) private readonly appService: AppService,
    @Optional() @Inject(PrismaService) private readonly prisma?: PrismaService,
    @Optional() @Inject(QueueService) private readonly queueService?: QueueService,
  ) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('test-services')
  getTestServices() {
    return {
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      hasSmtpUser: Boolean((process.env.SMTP_USER || process.env.MAIL_USER)?.trim()),
      hasSmtpPass: Boolean(
        (process.env.SMTP_PASS || process.env.SMTP_PASSWORD || process.env.MAIL_PASSWORD)?.trim(),
      ),
      hasAdminEmail: Boolean(process.env.ADMIN_EMAIL?.trim()),
    };
  }

  @Public()
  @Get('health')
  async getHealth() {
    let db = 'not_configured';
    if (this.prisma) {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        db = 'connected';
      } catch {
        db = 'disconnected';
      }
    }
    return {
      ok: db !== 'disconnected',
      status: db === 'disconnected' ? 'degraded' : 'ok',
      db,
      workerMode: 'serverless-inline',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      service: 'MRM Outreach AI API',
      uptime: process.uptime(),
    };
  }

  @Public()
  @Get('healthz')
  getHealthz() {
    return this.getHealth();
  }

  @Public()
  @Get('readyz')
  async getReadiness(@Res() res: Response) {
    const checks: Record<'database' | 'redis' | 'worker', 'ok' | 'error'> = {
      database: 'error',
      redis: 'error',
      worker: 'error',
    };

    try {
      if (this.prisma) {
        await Promise.race([
          this.prisma.$queryRaw`SELECT 1`,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('DB_TIMEOUT')), 2000),
          ),
        ]);
        checks.database = 'ok';
      }
    } catch {
      checks.database = 'error';
    }

    try {
      if (this.queueService && (await this.queueService.ping())) {
        checks.redis = 'ok';
      }
    } catch {
      checks.redis = 'error';
    }

    try {
      const workerResp = await fetch(`${getWorkerUrl().replace(/\/$/, '')}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (workerResp.ok) {
        checks.worker = 'ok';
      }
    } catch {
      checks.worker = 'error';
    }

    const allHealthy =
      checks.database === 'ok' &&
      checks.redis === 'ok' &&
      checks.worker === 'ok';

    return res.status(allHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({
      status: allHealthy ? 'ready' : 'degraded',
      checks,
    });
  }
}
