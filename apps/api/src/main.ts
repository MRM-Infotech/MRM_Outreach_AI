import { createConfiguredApp } from './app.factory';
import { appLogger } from './common/logging/logger';

async function bootstrap() {
  const app = await createConfiguredApp();

  const port = Number(process.env.PORT) || 3001;
  await app.listen(port);
  appLogger.info({ port }, 'MRM Outreach AI API listening');
}

bootstrap().catch((err) => {
  appLogger.fatal(
    {
      name: err instanceof Error ? err.name : 'UnknownError',
      message: err instanceof Error ? err.message : 'Bootstrap failed',
    },
    'Fatal error during API bootstrap',
  );
  process.exit(1);
});
