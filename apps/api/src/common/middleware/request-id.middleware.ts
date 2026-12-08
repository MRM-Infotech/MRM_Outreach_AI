import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { appLogger, stripQueryString } from '../logging/logger';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

export interface RequestWithId extends Request {
  requestId?: string;
}

export function requestIdMiddleware(
  req: RequestWithId,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && SAFE_REQUEST_ID_PATTERN.test(incoming)
      ? incoming
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    appLogger.info(
      {
        requestId,
        method: req.method,
        path: stripQueryString(req.originalUrl || req.url),
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
        headers: {
          authorization: req.headers.authorization,
          cookie: req.headers.cookie,
        },
      },
      'HTTP request completed',
    );
  });

  next();
}
