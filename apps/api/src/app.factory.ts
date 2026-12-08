import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { applyCoreSecurity, type CoreSecurityOptions } from './common/security/core-security';
import { assertAllowedOrigin } from './common/utils/cookie.util';

/**
 * Configures the NestJS Express application with the Step 1 security baseline:
 * - /api global prefix (excluding /healthz and /readyz)
 * - Request ID + redacted Pino logging
 * - Helmet headers, explicit CORS allowlist, body limits, timeouts, rate limiting
 * - Defense-in-depth Origin check on state-changing routes
 * - Strict global ValidationPipe (whitelist + transform + forbidNonWhitelisted)
 * - Global redacted exception filter (JSON 404 & generic 5xx with requestId)
 * - Graceful shutdown hooks
 */
export function configureApp(
  app: NestExpressApplication,
  securityOptions: CoreSecurityOptions = {},
): NestExpressApplication {
  app.setGlobalPrefix('api', { exclude: ['/readyz', '/healthz'] });
  applyCoreSecurity(app, securityOptions);
  app.use(assertAllowedOrigin);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  return app;
}

export async function createConfiguredApp(
  securityOptions: CoreSecurityOptions = {},
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  return configureApp(app, securityOptions);
}
