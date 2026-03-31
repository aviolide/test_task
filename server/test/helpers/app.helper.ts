import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import * as dotenv from 'dotenv';

dotenv.config({ path: `${__dirname}/../../.env` });

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  // Bind to a random OS-assigned port before tests fire requests.
  // Without this, concurrent supertest calls all race to call server.listen(0)
  // simultaneously; only the first succeeds, the rest get ECONNRESET.
  await app.listen(0);

  return app;
}
