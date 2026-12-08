import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const isServerError = status >= 500;

    // Never leak stack traces, internal errors, or SQL details to clients on 5xx
    const clientError = isServerError
      ? 'Internal server error'
      : exception instanceof HttpException
        ? exception.getResponse()
        : 'Request failed';

    const errorName = exception instanceof Error ? exception.name : 'UnknownError';
    const errorMsg = exception instanceof Error ? exception.message : String(exception);
    const safeSummary =
      exception instanceof HttpException && !isServerError
        ? JSON.stringify(clientError)
        : `${errorName}: ${errorMsg}`;

    this.logger.error(`[API_ERROR] ${request.method} ${request.url} -> ${status} (${safeSummary})`);

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      error: clientError,
    });
  }
}
