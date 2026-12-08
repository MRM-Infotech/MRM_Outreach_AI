export function getWorkerUrl(): string {
  const raw = (process.env.WORKER_URL || 'http://127.0.0.1:8001').trim();
  if (/^https?:\/\//i.test(raw)) {
    return raw.replace(/\/$/, '');
  }
  return `http://${raw.replace(/\/$/, '')}`;
}

export function getWorkerHeaders(): Record<string, string> {
  const secret = process.env.WORKER_SHARED_SECRET || process.env.INTERNAL_WORKER_SECRET;
  if (!secret) {
    throw new Error('WORKER_SHARED_SECRET is not configured');
  }
  return {
    'X-Worker-Secret': secret,
  };
}
