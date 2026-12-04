import 'reflect-metadata';
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { appValidationPipe } from './common/validation/validation';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: [/^http:\/\/(localhost|127\.0\.0\.1):5173$/],
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(appValidationPipe);
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Sales Order API')
    .setDescription('Register or log in, then use Authorize with your access token to test protected APIs.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
  Logger.log(`API is running at ${await app.getUrl()}/api`, 'Bootstrap');
  Logger.log(`Swagger UI is running at ${await app.getUrl()}/api/docs`, 'Bootstrap');
}
bootstrap();
