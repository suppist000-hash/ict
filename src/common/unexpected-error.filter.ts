import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

@Catch()
export class UnexpectedErrorFilter extends BaseExceptionFilter {
  private readonly safeLogger = new Logger(UnexpectedErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    if (error instanceof HttpException && error.getStatus() < 500) {
      return super.catch(error, host);
    }
    // Raw database errors may include record values or connection details.
    this.safeLogger.error('Request failed internally');
    super.catch(new HttpException('Internal server error', 500), host);
  }
}
