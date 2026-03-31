import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });

  // Listen for SIGTERM / SIGINT and run onApplicationShutdown + onModuleDestroy
  // on all providers (including PrismaService.$disconnect) before the process exits.
  app.enableShutdownHooks();

  const server = app.getHttpServer();
  // Keep-alive timeout slightly above typical LB/ingress idle timeout.
  // Prevents 502s when a pod is removed from rotation while idle connections are held open.
  server.keepAliveTimeout = 10_000; // ms
  server.headersTimeout   = 11_000; // must be > keepAliveTimeout

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Server started on port ${port}`);
}

bootstrap();
