import { ValidationPipe, BadRequestException } from '@nestjs/common';

/** Global request validation used by every controller. */
export const appValidationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) =>
    new BadRequestException({
      message: 'Validation failed',
      errors: errors.map((e) => ({
        field: e.property,
        constraints: e.constraints,
      })),
    }),
});
