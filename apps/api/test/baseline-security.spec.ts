import { Writable } from 'node:stream';
import { Controller, Get, HttpException, HttpStatus, InternalServerErrorException, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/env';
import { createAppLogger } from '../src/common/logging/logger';
import { configureApp } from '../src/app.factory';

@Controller('baseline-test')
class BaselineTestController {
  @Get('ok')
  ok() {
    return { status: 'ok' };
  }

  @Get('crash')
  crash() {
    throw new InternalServerErrorException('SQLSTATE 42P01 secret_table failed at pg_pool');
  }

  @Get('unhandled')
  unhandled() {
    throw new Error('Unhandled boom with secret_token=abc123');
  }

  @Get('bad')
  bad() {
    throw new HttpException('Bad input', HttpStatus.BAD_REQUEST);
  }
}

@Controller('auth')
class BaselineAuthTestController {
  @Get('ping')
  ping() {
    return { ok: true };
  }
}

@Module({
  controllers: [BaselineTestController, BaselineAuthTestController],
})
class BaselineTestModule {}

describe('Step 1 Backend Security Baseline', () => {
  describe('Config validation (fail-fast Zod)', () => {
    const validDevEnv = {
      NODE_ENV: 'development',
      PORT: '3001',
      DATABASE_URL: 'postgresql://app:pass@localhost:5432/mrm',
      JWT_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY: 'b'.repeat(32),
      WORKER_SHARED_SECRET: 'c'.repeat(32),
      CORS_ORIGINS: 'http://localhost:3000',
      REDIS_URL: 'redis://localhost:6379',
      WORKER_URL: 'http://127.0.0.1:8001',
    };

    it('accepts a valid configuration', () => {
      const parsed = validateEnv(validDevEnv);
      expect(parsed.PORT).toBe(3001);
      expect(parsed.ACCESS_TOKEN_TTL).toBe('15m');
      expect(parsed.WORKER_URL).toBe('http://127.0.0.1:8001');
    });

    it('rejects missing required variables outside test mode without leaking values', () => {
      expect(() =>
        validateEnv({
          NODE_ENV: 'production',
          JWT_SECRET: 'short',
        }),
      ).toThrow(/DATABASE_URL|JWT_SECRET|ENCRYPTION_KEY|WORKER_SHARED_SECRET/);
    });

    it('rejects weak secrets shorter than 32 characters', () => {
      expect(() =>
        validateEnv({
          ...validDevEnv,
          JWT_SECRET: 'too-short-secret',
        }),
      ).toThrow(/JWT_SECRET.*32/);
    });

    it('rejects wildcard CORS_ORIGINS', () => {
      expect(() =>
        validateEnv({
          ...validDevEnv,
          CORS_ORIGINS: '*',
        }),
      ).toThrow(/CORS_ORIGINS/);
    });
  });

  describe('Pino log redaction', () => {
    it('redacts authorization headers, cookies, passwords, tokens, secrets, and email addresses', () => {
      const chunks: string[] = [];
      const stream = new Writable({
        write(chunk, _enc, cb) {
          chunks.push(chunk.toString('utf8'));
          cb();
        },
      });

      const logger = createAppLogger(stream);
      logger.info(
        {
          req: {
            headers: {
              authorization: 'Bearer super-secret-jwt-value',
              cookie: 'access_token=my-cookie-secret',
              'x-worker-secret': 'worker-secret-value-1234567890123456',
            },
          },
          password: 'PlaintextPassword!99',
          token: 'raw-refresh-token-xyz',
          email: 'alice@company.example',
          note: 'Contact bob.smith@domain.example with Bearer abcdef123456 and ?token=leakme',
        },
        'Audit test message for carol@example.org',
      );

      const output = chunks.join('\n');
      expect(output).not.toContain('super-secret-jwt-value');
      expect(output).not.toContain('my-cookie-secret');
      expect(output).not.toContain('worker-secret-value-1234567890123456');
      expect(output).not.toContain('PlaintextPassword!99');
      expect(output).not.toContain('raw-refresh-token-xyz');
      expect(output).not.toContain('alice@company.example');
      expect(output).not.toContain('bob.smith@domain.example');
      expect(output).not.toContain('carol@example.org');
      expect(output).not.toContain('leakme');
      expect(output).toContain('[REDACTED]');
      expect(output).toContain('[REDACTED_EMAIL]');
    });
  });

  describe('Error handler, JSON 404, CORS, Security Headers & Rate Limiter', () => {
    it('hides stack traces & SQL details in production mode, strips query strings, and sets X-Request-Id', async () => {
      const prevNodeEnv = process.env.NODE_ENV;
      const prevOrigins = process.env.CORS_ORIGINS;
      process.env.NODE_ENV = 'production';
      process.env.CORS_ORIGINS = 'https://app.mrm.example';

      const moduleRef = await Test.createTestingModule({
        imports: [BaselineTestModule],
      }).compile();
      const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
      configureApp(app, { useRedisStore: false, globalMax: 100, authMax: 3 });
      await app.init();

      try {
        // 5xx crash hides internal message & stack trace
        const crashRes = await request(app.getHttpServer())
          .get('/api/baseline-test/crash?token=should-not-echo')
          .expect(500);
        expect(crashRes.headers['x-request-id']).toBeTruthy();
        expect(crashRes.body.error).toBe('Internal server error');
        expect(crashRes.body.requestId).toBe(crashRes.headers['x-request-id']);
        expect(crashRes.body.path).toBe('/api/baseline-test/crash');
        expect(JSON.stringify(crashRes.body)).not.toContain('SQLSTATE');
        expect(JSON.stringify(crashRes.body)).not.toContain('should-not-echo');
        expect(JSON.stringify(crashRes.body)).not.toContain('stack');

        // Unhandled error also returns generic 500
        const unhandledRes = await request(app.getHttpServer())
          .get('/api/baseline-test/unhandled')
          .expect(500);
        expect(unhandledRes.body.error).toBe('Internal server error');
        expect(JSON.stringify(unhandledRes.body)).not.toContain('secret_token');

        // JSON 404 for unknown route
        const notFoundRes = await request(app.getHttpServer())
          .get('/api/does-not-exist?email=test@example.com')
          .expect(404);
        expect(notFoundRes.headers['content-type']).toMatch(/application\/json/);
        expect(notFoundRes.body.statusCode).toBe(404);
        expect(notFoundRes.body.requestId).toBeTruthy();
        expect(notFoundRes.body.path).toBe('/api/does-not-exist');

        // Security headers
        const okRes = await request(app.getHttpServer())
          .get('/api/baseline-test/ok')
          .set('Origin', 'https://app.mrm.example')
          .expect(200);
        expect(okRes.headers['x-powered-by']).toBeUndefined();
        expect(okRes.headers['x-content-type-options']).toBe('nosniff');
        expect(okRes.headers['x-frame-options']).toBe('DENY');
        expect(okRes.headers['content-security-policy']).toContain("default-src 'none'");
        expect(okRes.headers['access-control-allow-origin']).toBe('https://app.mrm.example');
        expect(okRes.headers['access-control-allow-credentials']).toBe('true');

        // Denied CORS origin does not receive ACAO header
        const deniedRes = await request(app.getHttpServer())
          .get('/api/baseline-test/ok')
          .set('Origin', 'https://evil.attacker.example');
        expect(deniedRes.status).toBeGreaterThanOrEqual(400);
        expect(deniedRes.headers['access-control-allow-origin']).toBeUndefined();

        // Auth rate limiter enforces threshold (authMax = 3)
        await request(app.getHttpServer()).get('/api/auth/ping').expect(200);
        await request(app.getHttpServer()).get('/api/auth/ping').expect(200);
        await request(app.getHttpServer()).get('/api/auth/ping').expect(200);
        const limited = await request(app.getHttpServer()).get('/api/auth/ping').expect(429);
        expect(limited.body.error).toMatch(/Too many authentication attempts/i);
      } finally {
        await app.close();
        process.env.NODE_ENV = prevNodeEnv;
        process.env.CORS_ORIGINS = prevOrigins;
      }
    });
  });
});
