import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseWsExceptionFilter, WsException } from '@nestjs/websockets';

/**
 * Nest turns any non-WsException thrown in a gateway into a bare
 * "Internal server error". Keep the real message so the client can tell an
 * expired token from a bad payload.
 */
@Catch()
export class WsExceptionsFilter extends BaseWsExceptionFilter {
  constructor() {
    super({ includeCause: false });
  }

  catch(exception: unknown, host: ArgumentsHost) {
    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const raw =
        typeof response === 'string'
          ? response
          : (response as { message?: unknown }).message;
      const message = Array.isArray(raw)
        ? raw.join(', ')
        : typeof raw === 'string'
          ? raw
          : exception.message;

      return super.catch(new WsException(message), host);
    }

    return super.catch(exception, host);
  }
}
