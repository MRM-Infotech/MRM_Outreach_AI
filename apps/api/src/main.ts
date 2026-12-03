import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { applyCoreSecurity } from './common/security/core-security';
import { PrismaService } from './prisma/prisma.service';
import { startV11Workers, stopV11Workers } from './workers/v11.workers';
import { closeV11Queues } from './common/queues/v11.queues';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  app.setGlobalPrefix('api', { exclude: ['/readyz', '/healthz'] });
  applyCoreSecurity(app);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  // Enable shutdown hooks for graceful termination
  app.enableShutdownHooks();

  // Start v1.1 BullMQ workers (export-jobs & agent-runs)
  const prisma = app.get(PrismaService);
  startV11Workers(prisma);

  const shutdown = async () => {
    await stopV11Workers();
    await closeV11Queues();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`MRM Outreach AI API v1.0.0 running on http://localhost:${port}/api`);
}

bootstrap().catch((err) => {
  console.error('Fatal error during API bootstrap:', {
    name: err instanceof Error ? err.name : 'UnknownError',
    message: err instanceof Error ? err.message : 'Bootstrap failed',
  });
  process.exit(1);
});
