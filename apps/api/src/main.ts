import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import { ZodValidationPipe } from 'nestjs-zod';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app/app.module';
import { GlobalExceptionFilter } from './common/filters';

/*
 * Entry point — supports three modes via PROCESS_TYPE env var:
 *
 *   PROCESS_TYPE=api     → HTTP server only (no cron, no workers)
 *   PROCESS_TYPE=cron    → Cron scheduler only (enqueues jobs, no HTTP)
 *   PROCESS_TYPE=worker  → BullMQ workers only (no HTTP, no cron)
 *   PROCESS_TYPE unset   → everything in one process (local dev)
 *
 * Production: run three instances of the same build:
 *   PROCESS_TYPE=api    node dist/main.js
 *   PROCESS_TYPE=cron   node dist/main.js
 *   PROCESS_TYPE=worker node dist/main.js
 *
 * All connect to the same Redis and Postgres.
 */
async function bootstrap() {
  const processType = process.env.PROCESS_TYPE || 'all';

  // Non-HTTP modes: worker (BullMQ consumers) or cron (scheduler only)
  if (processType === 'worker' || processType === 'cron') {
    const app = await NestFactory.createApplicationContext(AppModule);

    const label = processType === 'worker' ? 'Worker' : 'Cron';
    const shutdown = async () => {
      Logger.log(`${label} shutting down...`, label);
      await app.close();
      process.exit(0);
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

    const desc = processType === 'worker'
      ? 'BullMQ worker started — processing jobs'
      : 'Cron scheduler started — dispatching jobs';
    Logger.log(desc, label);
    return;
  }

  // API mode (or all mode): HTTP server
  const app = await NestFactory.create(AppModule);

  // WebSocket adapter (ws)
  app.useWebSocketAdapter(new WsAdapter(app));

  // Global prefix for all routes
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);

  // Enable CORS for frontend
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  });

  // Global Zod validation pipe
  app.useGlobalPipes(new ZodValidationPipe());

  // Global exception filter
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle('Predify API')
    .setDescription(
      'Prediction Market Aggregator API - Aggregates data from Polymarket and Kalshi',
    )
    .setVersion('1.0')
    .addTag('markets', 'Prediction market endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT || 3333;
  await app.listen(port);
  Logger.log(
    `Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
  Logger.log(`Swagger documentation: http://localhost:${port}/docs`);
}

bootstrap();
