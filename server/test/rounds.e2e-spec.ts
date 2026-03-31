import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.helper';
import { cleanDatabase, seedUsers, createActiveRound, createFinishedRound, prisma } from './helpers/db.helper';
import { getToken } from './helpers/auth.helper';

describe('Rounds (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase();
    await seedUsers();
    adminToken = await getToken(app, 'admin', 'admin');
    userToken  = await getToken(app, 'roma',  'roma');
  });

  it('GET /rounds — without token returns 401', async () => {
    await request(app.getHttpServer()).get('/rounds').expect(401);
  });

  it('GET /rounds — returns empty array initially', async () => {
    const res = await request(app.getHttpServer())
      .get('/rounds')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
  });

  it('GET /rounds — returns created rounds', async () => {
    await createActiveRound();
    const res = await request(app.getHttpServer())
      .get('/rounds')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(res.body.length).toBe(1);
  });

  it('POST /round — non-admin returns 403', async () => {
    await request(app.getHttpServer())
      .post('/round')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('POST /round — admin creates round with correct fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/round')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(res.body.uuid).toBeDefined();
    expect(res.body.start_datetime).toBeDefined();
    expect(res.body.end_datetime).toBeDefined();
    expect(res.body.status).toBe('scheduled');
  });

  it('GET /round/:uuid — returns round with currentUserScore 0', async () => {
    const uuid = await createActiveRound();
    const res = await request(app.getHttpServer())
      .get(`/round/${uuid}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.round.uuid).toBe(uuid);
    expect(res.body.currentUserScore).toBe(0);
  });

  it('GET /round/:uuid — non-existent uuid returns 404', async () => {
    await request(app.getHttpServer())
      .get('/round/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(404);
  });

  it('GET /round/:uuid — finished round returns totalScore, bestPlayer, currentUserScore', async () => {
    const uuid = await createFinishedRound();
    // создаём счёт для пользователя
    await prisma.score.create({ data: { user: 'roma', round: uuid, taps: 5 } });

    const res = await request(app.getHttpServer())
      .get(`/round/${uuid}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(res.body.totalScore).toBeDefined();
    expect(res.body.currentUserScore).toBe(5); // scoreFromTapsCount(5)=5
    expect(res.body.bestPlayer).toBeDefined();
    expect(res.body.bestPlayer.username).toBe('roma');
  });
});
