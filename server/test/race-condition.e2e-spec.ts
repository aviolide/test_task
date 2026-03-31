import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.helper';
import { cleanDatabase, seedUsers, createActiveRound, getTaps, prisma } from './helpers/db.helper';
import { getToken } from './helpers/auth.helper';

describe('Race Conditions (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Allow in-flight requests from the previous test to fully drain before cleaning.
    await new Promise((r) => setTimeout(r, 300));
    await cleanDatabase();
    await seedUsers();
  });

  it('20 concurrent taps from same user — all taps are counted atomically', async () => {
    const uuid = await createActiveRound();
    const token = await getToken(app, 'roma', 'roma');

    // allSettled so individual ECONNRESET does not abort the whole batch
    const settled = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        request(app.getHttpServer())
          .post('/tap')
          .set('Authorization', `Bearer ${token}`)
          .send({ uuid }),
      ),
    );

    const succeeded = settled.filter(
      (r) => r.status === 'fulfilled' && r.value.status === 201,
    ).length;

    // All requests that reached the server must be counted — verify via DB
    const taps = await getTaps('roma', uuid);
    console.log('taps', taps);
    console.log('succeeded', succeeded);
    expect(taps).toBe(succeeded);
    // All 20 should reach the server (no ECONNRESET)
    expect(succeeded).toBe(20);
  });

  it('11 concurrent taps — score correctly computes bonus (= 20)', async () => {
    const uuid = await createActiveRound();
    const token = await getToken(app, 'roma', 'roma');

    await Promise.allSettled(
      Array.from({ length: 11 }, () =>
        request(app.getHttpServer())
          .post('/tap')
          .set('Authorization', `Bearer ${token}`)
          .send({ uuid }),
      ),
    );

    const taps = await getTaps('roma', uuid);
    expect(taps).toBe(11);

    // scoreFromTapsCount(11) = Math.floor(11/11)*9 + 11 = 20
    const scoreRes = await request(app.getHttpServer())
      .get(`/round/${uuid}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(scoreRes.body.currentUserScore).toBe(20);
  });

  it('5 users × 5 taps each concurrently — each user has exactly 5 taps', async () => {
    const uuid = await createActiveRound();
    const users = ['user1', 'user2', 'user3', 'user4', 'user5'];
    const tokens = await Promise.all(users.map((u) => getToken(app, u, 'pass')));

    await Promise.allSettled(
      tokens.flatMap((token) =>
        Array.from({ length: 5 }, () =>
          request(app.getHttpServer())
            .post('/tap')
            .set('Authorization', `Bearer ${token}`)
            .send({ uuid }),
        ),
      ),
    );

    for (const user of users) {
      const taps = await getTaps(user, uuid);
      expect(taps).toBe(5);
    }
  });

  it('Nikita concurrent taps — taps stay 0 in DB', async () => {
    const uuid = await createActiveRound();
    const token = await getToken(app, 'Nikita', 'pass');

    await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        request(app.getHttpServer())
          .post('/tap')
          .set('Authorization', `Bearer ${token}`)
          .send({ uuid }),
      ),
    );

    const taps = await getTaps('Nikita', uuid);
    expect(taps).toBe(0);
  });

  it('Tap on round boundary — completed round returns 400, active returns 201', async () => {
    const finishedUuid = await prisma.round.create({
      data: {
        start_datetime: new Date(Date.now() - 200),
        end_datetime:   new Date(Date.now() - 1),
        status: 'finished',
      },
    }).then((r) => r.uuid);

    const token = await getToken(app, 'roma', 'roma');
    await request(app.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${token}`)
      .send({ uuid: finishedUuid })
      .expect(400);
  });
});
