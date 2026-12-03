export function getWorkerUrl(): string {
  return process.env.WORKER_URL || 'http://localhost:8001';
}

export function getWorkerHeaders(): Record<string, string> {
  const secret = process.env.INTERNAL_WORKER_SECRET;
  if (!secret) {
    throw new Error('INTERNAL_WORKER_SECRET is not configured');
  }
  return {
    'X-Worker-Secret': secret,
  };
}
