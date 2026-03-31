import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';

export async function getToken(app: INestApplication, username: string, password: string): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/auth')
    .send({ username, password })
    .expect(201);
  return res.body.access_token as string;
}

export function decodeJwt(token: string): { username: string; sub: string; role: string } {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
}
