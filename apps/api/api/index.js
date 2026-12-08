const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');

const distRoot = fs.existsSync(path.join(__dirname, '../dist/app.module.js'))
  ? path.join(__dirname, '../dist')
  : path.join(__dirname, '../dist/src');

try {
  if (process.env.VERCEL !== '1') {
    require(path.join(distRoot, 'config/load-env'));
  }
} catch {
  // Ignore if running before build
}

let cachedServer = null;

async function getServer() {
  if (cachedServer) return cachedServer;

  const express = require('express');
  const { ValidationPipe } = require('@nestjs/common');
  const { NestFactory } = require('@nestjs/core');
  const { ExpressAdapter } = require('@nestjs/platform-express');
  const { AppModule } = require(path.join(distRoot, 'app.module'));
  const { AllExceptionsFilter } = require(path.join(distRoot, 'common/filters/http-exception.filter'));
  const { applyCoreSecurity } = require(path.join(distRoot, 'common/security/core-security'));
  const { assertAllowedOrigin, verifyCsrfProtection } = require(path.join(distRoot, 'common/utils/cookie.util'));

  const server = express();
  server.get('/', (_req, res) =>
    res.status(200).json({ ok: true, service: 'mrm-outreach-api', health: '/api/health' }),
  );

  const app = await NestFactory.create(AppModule, new ExpressAdapter(server), {
    bodyParser: false,
    logger: ['error', 'warn'],
  });

  app.setGlobalPrefix('api', { exclude: ['/readyz', '/healthz'] });
  applyCoreSecurity(app);
  app.use(assertAllowedOrigin);
  app.use(verifyCsrfProtection);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  await app.init();
  cachedServer = server;
  return cachedServer;
}

module.exports = async function handler(req, res) {
  if (req.url === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
    return res.status(200).json({ ok: true, service: 'mrm-outreach-api', health: '/api/health' });
  }
  try {
    const server = await getServer();
    return server(req, res);
  } catch (err) {
    console.error('VERCEL_API_BOOT_ERROR:', err);
    return res.status(500).json({
      statusCode: 500,
      error: 'Internal server error',
      stage: 'serverless_bootstrap',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
};
