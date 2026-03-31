import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.helper';
import {
  cleanDatabase, seedUsers,
  createActiveRound, createScheduledRound, createFinishedRound,
  getTaps,
} from './helpers/db.helper';
import { getToken } from './helpers/auth.helper';

describe('Tap (e2e)', () => {
  let app: INestApplication;
  let userToken: string;
  let nikitaToken: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase();
    await seedUsers();
    userToken   = await getToken(app, 'roma',    'roma');
    nikitaToken = await getToken(app, 'Nikita',  'pass');
  });

  it('POST /tap — without token returns 401', async () => {
    const uuid = await createActiveRound();
    await request(app.getHttpServer()).post('/tap').send({ uuid }).expect(401);
  });

  it('POST /tap — non-existent round returns 404', async () => {
    await request(app.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ uuid: '00000000-0000-0000-0000-000000000000' })
      .expect(404);
  });

  it('POST /tap — scheduled (not yet started) round returns 400', async () => {
    const uuid = await createScheduledRound();
    await request(app.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ uuid })
      .expect(400);
  });

  it('POST /tap — finished round returns 400', async () => {
    const uuid = await createFinishedRound();
    await request(app.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ uuid })
      .expect(400);
  });

  it('POST /tap — active round returns score', async () => {
    const uuid = await createActiveRound();
    const res = await request(app.getHttpServer())
      .post('/tap')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ uuid })
      .expect(201);
    expect(res.body.score).toBeDefined();
    expect(typeof res.body.score).toBe('number');
  });

  it('1 tap = 1 point', async () => {
    const uuid = await createActiveRound();
    const res = await request(app.getHttpServer())
      .post('/tap').set('Authorization', `Bearer ${userToken}`).send({ uuid });
    expect(res.body.score).toBe(1);
  });

  it('10 taps = 10 points', async () => {
    const uuid = await createActiveRound();
    let score = 0;
    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post('/tap').set('Authorization', `Bearer ${userToken}`).send({ uuid });
      score = res.body.score;
    }
    expect(score).toBe(10);
  });

  it('11 taps = 20 points (every 11th gives bonus)', async () => {
    const uuid = await createActiveRound();
    let score = 0;
    for (let i = 0; i < 11; i++) {
      const res = await request(app.getHttpServer())
        .post('/tap').set('Authorization', `Bearer ${userToken}`).send({ uuid });
      score = res.body.score;
    }
    expect(score).toBe(20);
  });

  it('22 taps = 40 points', async () => {
    const uuid = await createActiveRound();
    let score = 0;
    for (let i = 0; i < 22; i++) {
      const res = await request(app.getHttpServer())
        .post('/tap').set('Authorization', `Bearer ${userToken}`).send({ uuid });
      score = res.body.score;
    }
    expect(score).toBe(40);
  });

  it('Nikita: taps do not count — score stays 0', async () => {
    const uuid = await createActiveRound();
    for (let i = 0; i < 5; i++) {
      const res = await request(app.getHttpServer())
        .post('/tap').set('Authorization', `Bearer ${nikitaToken}`).send({ uuid });
      expect(res.body.score).toBe(0);
    }
    const taps = await getTaps('Nikita', uuid);
    expect(taps).toBe(0);
  });

  it('getRound returns updated currentUserScore after taps', async () => {
    const adminToken = await getToken(app, 'admin', 'admin');
    const uuid = await createActiveRound();

    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer())
        .post('/tap').set('Authorization', `Bearer ${userToken}`).send({ uuid });
    }

    const res = await request(app.getHttpServer())
      .get(`/round/${uuid}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.currentUserScore).toBe(3);
  });
});
