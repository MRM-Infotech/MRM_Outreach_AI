import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { appLogger, stripQueryString } from '../logging/logger';
import type { RequestWithId } from '../middleware/request-id.middleware';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const isServerError = status >= 500;
    const isProd = process.env.NODE_ENV === 'production';
    const requestId = request.requestId ?? 'unknown';
    const cleanPath = stripQueryString(request.originalUrl || request.url || '/');

    // Never leak stack traces, SQL errors, secrets, or infrastructure details to clients
    let clientError: string | Record<string, unknown>;
    if (isServerError) {
      clientError = 'Internal server error';
    } else if (exception instanceof HttpException) {
      const resp = exception.getResponse();
      if (typeof resp === 'string') {
        clientError = resp;
      } else if (resp && typeof resp === 'object') {
        const record = resp as Record<string, unknown>;
        clientError = {
          message: record.message ?? 'Request failed',
          ...(record.error ? { error: record.error } : {}),
          ...(record.issues ? { issues: record.issues } : {}),
        };
      } else {
        clientError = 'Request failed';
      }
    } else {
      clientError = 'Request failed';
    }

    // Log full structured details only to redacted Pino logger
    if (isServerError) {
      appLogger.error(
        {
          requestId,
          method: request.method,
          path: cleanPath,
          statusCode: status,
          err: exception,
        },
        'Unhandled server exception',
      );
    } else {
      appLogger.warn(
        {
          requestId,
          method: request.method,
          path: cleanPath,
          statusCode: status,
          error: isProd ? undefined : clientError,
        },
        'Client request error',
      );
    }

    response.status(status).json({
      statusCode: status,
      requestId,
      timestamp: new Date().toISOString(),
      path: cleanPath,
      error: clientError,
    });
  }
}
