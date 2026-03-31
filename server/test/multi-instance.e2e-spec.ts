/**
 * Multi-instance tests verify that the system works correctly when running
 * multiple backend instances sharing the same PostgreSQL database.
 * This simulates the deployment scenario: 1 DB + 3 Node.js containers.
 *
 * Key properties tested:
 * - Stateless JWT: token issued by instance A is accepted by instance B
 * - Shared state: rounds created on A are visible on B
 * - Concurrent taps across instances: DB atomicity ensures correct counts
 */
import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.helper';
import { cleanDatabase, seedUsers, createActiveRound, getTaps } from './helpers/db.helper';
import { getToken } from './helpers/auth.helper';

describe('Multi-instance (e2e)', () => {
  let app1: INestApplication;
  let app2: INestApplication;

  beforeAll(async () => {
    // Two independent NestJS app instances — same DB, same JWT_SECRET
    [app1, app2] = await Promise.all([createTestApp(), createTestApp()]);
  });

  afterAll(async () => {
    await Promise.all([app1.close(), app2.close()]);
  });

  beforeEach(async () => {
    await new Promise((r) => setTimeout(r, 100));
    await cleanDatabase();
    await seedUsers();
  });

  it('JWT token from instance 1 is accepted by instance 2 (stateless auth)', async () => {
    const token = await getToken(app1, 'roma', 'roma');

    const res = await request(app2.getHttpServer())
      .get('/rounds')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  it('Round created on instance 1 is visible on instance 2', async () => {
    const adminToken = await getToken(app1, 'admin', 'admin');

    const createRes = await request(app1.getHttpServer())
      .post('/round')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    const uuid = createRes.body.uuid;

    const token2 = await getToken(app2, 'roma', 'roma');
    const listRes = await request(app2.getHttpServer())
      .get('/rounds')
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);

    expect(listRes.body.some((r: { uuid: string }) => r.uuid === uuid)).toBe(true);
  });

  it('Tap on instance 1 is reflected when queried on instance 2', async () => {
    const uuid = await createActiveRound();
    const token = await getToken(app1, 'roma', 'roma');

    await request(app1.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${token}`)
      .send({ uuid })
      .expect(201);

    const token2 = await getToken(app2, 'roma', 'roma');
    const res = await request(app2.getHttpServer())
      .get(`/round/${uuid}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(200);

    expect(res.body.currentUserScore).toBe(1);
  });

  it('Concurrent taps split across two instances are all counted in DB', async () => {
    const uuid = await createActiveRound();
    const token1 = await getToken(app1, 'roma', 'roma');
    const token2 = await getToken(app2, 'roma', 'roma');

    const half = 10;
    await Promise.all([
      ...Array.from({ length: half }, () =>
        request(app1.getHttpServer())
          .post('/tap')
          .set('Authorization', `Bearer ${token1}`)
          .send({ uuid }),
      ),
      ...Array.from({ length: half }, () =>
        request(app2.getHttpServer())
          .post('/tap')
          .set('Authorization', `Bearer ${token2}`)
          .send({ uuid }),
      ),
    ]);

    const taps = await getTaps('roma', uuid);
    expect(taps).toBe(half * 2);
  });

  it('Round list is identical on both instances (no per-instance state)', async () => {
    await createActiveRound();
    await createActiveRound();

    const token1 = await getToken(app1, 'roma', 'roma');
    const token2 = await getToken(app2, 'roma', 'roma');

    const [res1, res2] = await Promise.all([
      request(app1.getHttpServer()).get('/rounds').set('Authorization', `Bearer ${token1}`),
      request(app2.getHttpServer()).get('/rounds').set('Authorization', `Bearer ${token2}`),
    ]);

    expect(res1.body.length).toBe(res2.body.length);
    const ids1 = res1.body.map((r: { uuid: string }) => r.uuid).sort();
    const ids2 = res2.body.map((r: { uuid: string }) => r.uuid).sort();
    expect(ids1).toEqual(ids2);
  });
});
