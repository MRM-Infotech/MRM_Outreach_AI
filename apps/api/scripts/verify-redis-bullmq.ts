import 'dotenv/config';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

const TEST_QUEUE_NAME = 'mrm-redis-healthcheck-test';

function createClient() {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error('REDIS_URL is missing in apps/api/.env');
  }
  const isTls = redisUrl.startsWith('rediss://');
  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 5000,
    ...(isTls ? { tls: {} } : {}),
  });
}

async function main() {
  const redisUrl = process.env.REDIS_URL ?? '';
  const safeHost = redisUrl.replace(/\/\/[^@]+@/, '//***@');
  console.log(`1. Testing Redis connection to: ${safeHost}`);

  const pingClient = createClient();
  const pong = await pingClient.ping();
  if (pong !== 'PONG') throw new Error(`Unexpected PING reply: ${pong}`);
  console.log('   PASS: Redis PING -> PONG');

  console.log('2. Testing BullMQ enqueue -> worker round-trip...');
  const queueConn = createClient();
  const workerConn = createClient();

  const queue = new Queue(TEST_QUEUE_NAME, { connection: queueConn as any });
  let completedPayload: unknown = null;

  const worker = new Worker(
    TEST_QUEUE_NAME,
    async (job) => {
      completedPayload = job.data;
      return { processed: true, echo: job.data };
    },
    { connection: workerConn as any, concurrency: 1 }
  );

  const done = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Timed out waiting for BullMQ worker to process test job')),
      10000
    );
    worker.on('completed', () => {
      clearTimeout(timer);
      resolve();
    });
    worker.on('failed', (_job, err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  await queue.add('smoke-job', { check: 'mrm-v11-ok', ts: Date.now() }, {
    removeOnComplete: true,
    removeOnFail: true,
  });

  await done;
  console.log('   PASS: BullMQ job processed:', completedPayload);

  // Clean up test keys and close sockets
  await worker.close();
  await queue.obliterate({ force: true });
  await queue.close();
  pingClient.disconnect();
  queueConn.disconnect();
  workerConn.disconnect();

  console.log('\nALL REDIS & BULLMQ CHECKS PASSED.');
}

main().catch((err) => {
  console.error('\nREDIS/BULLMQ VERIFICATION FAILED:', err.message);
  process.exit(1);
});
