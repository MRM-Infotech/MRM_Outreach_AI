import './config/load-env';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { applyCoreSecurity } from './common/security/core-security';
import { assertAllowedOrigin, verifyCsrfProtection } from './common/utils/cookie.util';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  app.setGlobalPrefix('api', { exclude: ['/', '/readyz', '/healthz'] });
  applyCoreSecurity(app);
  app.use(assertAllowedOrigin);
  app.use(verifyCsrfProtection);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  // Enable shutdown hooks for graceful termination (V11WorkerLifecycle handles worker/queue cleanup)
  app.enableShutdownHooks();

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
