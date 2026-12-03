import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { getUploadDir } from './common/utils/upload-path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const uploadDir = getUploadDir();
  app.use('/uploads', express.static(uploadDir, { maxAge: '1d' }));

  const corsOrigins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('EsgisHub API')
    .setDescription(
      'API de la plateforme de hackathons EsgisHub. Authentification par cookie httpOnly ou Bearer token.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('access_token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Mode worker dedie : aucun port HTTP n'est ouvert, seuls les jobs BullMQ
  // (et l'acces a la base) sont actifs.
  if (config.get<boolean>('EXECUTION_WORKER_ONLY', false)) {
    await app.init();
    app.flushLogs();
    Logger.log(
      "Worker d'exécution démarré (file BullMQ uniquement, sans HTTP)",
      'Bootstrap',
    );
    return;
  }

  const port = config.get<number>('PORT', 4000);
  await app.listen(port);
  Logger.log(`API disponible sur http://localhost:${port}/api`, 'Bootstrap');
  Logger.log(`Swagger sur http://localhost:${port}/api/docs`, 'Bootstrap');
}

void bootstrap().catch((error: unknown) => {
  Logger.error(
    error instanceof Error ? (error.stack ?? error.message) : String(error),
    undefined,
    'Bootstrap',
  );
  process.exit(1);
});
