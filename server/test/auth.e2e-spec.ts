import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './helpers/app.helper';
import { cleanDatabase } from './helpers/db.helper';
import { decodeJwt } from './helpers/auth.helper';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('POST /auth — creates new user and returns access_token', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'newuser', password: 'pass123' })
      .expect(201);

    expect(res.body.access_token).toBeDefined();
    expect(typeof res.body.access_token).toBe('string');
  });

  it('POST /auth — second login with same credentials returns token', async () => {
    await request(app.getHttpServer()).post('/auth').send({ username: 'user1', password: 'pass' });
    const res = await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'user1', password: 'pass' })
      .expect(201);
    expect(res.body.access_token).toBeDefined();
  });

  it('POST /auth — wrong password returns 401', async () => {
    await request(app.getHttpServer()).post('/auth').send({ username: 'user2', password: 'correct' });
    await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'user2', password: 'wrong' })
      .expect(401);
  });

  it('POST /auth — username "Nikita" gets role nikita', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'Nikita', password: 'pass' })
      .expect(201);
    const payload = decodeJwt(res.body.access_token);
    expect(payload.role).toBe('nikita');
  });

  it('POST /auth — username "admin" gets role admin', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'admin', password: 'pass' })
      .expect(201);
    const payload = decodeJwt(res.body.access_token);
    expect(payload.role).toBe('admin');
  });

  it('POST /auth — other usernames get role user', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth')
      .send({ username: 'Ivan', password: 'pass' })
      .expect(201);
    const payload = decodeJwt(res.body.access_token);
    expect(payload.role).toBe('user');
  });
});
