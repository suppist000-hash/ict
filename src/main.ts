import 'reflect-metadata';
import 'dotenv/config';
import { Logger, LoggerService } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { appValidationPipe } from './common/validation/validation';
import { UnexpectedErrorFilter } from './common/unexpected-error.filter';

export async function createApp(logger?: LoggerService | false) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger, abortOnError: false });
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: [/^http:\/\/(localhost|127\.0\.0\.1):5173$/],
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(appValidationPipe);
  app.useGlobalFilters(new UnexpectedErrorFilter(app.get(HttpAdapterHost).httpAdapter));
  app.disable('x-powered-by');
  app.use('/api', (_req: IncomingMessage, res: ServerResponse, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.useStaticAssets(resolve(__dirname, '../web'), {
    prefix: '/ict/',
    setHeaders: res => {
      res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
    },
  });
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Sales Order API')
    .setDescription('Register or log in, then use Authorize with your access token to test protected APIs.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
  return app;
}

async function bootstrap() {
  const app = await createApp();
  await app.listen(process.env.PORT || 3000, process.env.HOST || '127.0.0.1');
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
  Logger.log(`API is running at ${await app.getUrl()}/api`, 'Bootstrap');
  Logger.log(`Swagger UI is running at ${await app.getUrl()}/api/docs`, 'Bootstrap');
  Logger.log(`ICT workspace is running at ${await app.getUrl()}/ict/`, 'Bootstrap');
}

if (require.main === module) {
  bootstrap().catch(() => {
    Logger.error('Application startup failed', 'Bootstrap');
    process.exitCode = 1;
  });
}
