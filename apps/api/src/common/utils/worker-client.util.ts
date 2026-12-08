export function getWorkerUrl(): string {
  const raw = (process.env.WORKER_URL || 'http://localhost:8001').trim();
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  return `http://${raw}`;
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
