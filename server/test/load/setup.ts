import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config({ path: `${__dirname}/../../.env` });

const API = `http://localhost:${process.env.PORT ?? 3000}`;

async function loginOrCreate(username: string, password: string): Promise<string> {
  const res = await fetch(`${API}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json() as { access_token: string };
  return data.access_token;
}

async function createRound(token: string): Promise<string> {
  const res = await fetch(`${API}/round`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  const data = await res.json() as { uuid: string; start_datetime: string };
  return data.uuid;
}

export interface LoadTestSetup {
  tokens: string[];
  roundUuid: string;
  apiUrl: string;
}

export async function setupLoadTest(numUsers = 10): Promise<LoadTestSetup> {
  const prisma = new PrismaClient();

  // Ensure admin exists
  const existing = await prisma.user.findUnique({ where: { login: 'admin' } });
  if (!existing) {
    await prisma.user.create({
      data: { login: 'admin', password_hash: await bcrypt.hash('admin', 10), role: 'admin' },
    });
  }

  await prisma.$disconnect();

  const adminToken = await loginOrCreate('admin', 'admin');

  // Create active round (start in past)
  const roundRes = await fetch(`${API}/round`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  });
  const roundData = await roundRes.json() as { uuid: string };
  const roundUuid = roundData.uuid;

  // Patch round to be active immediately (start in past)
  const prisma2 = new PrismaClient();
  await prisma2.round.update({
    where: { uuid: roundUuid },
    data: {
      start_datetime: new Date(Date.now() - 5_000),
      end_datetime: new Date(Date.now() + 120_000),
    },
  });
  await prisma2.$disconnect();

  // Create/login N users
  const tokens: string[] = [];
  for (let i = 0; i < numUsers; i++) {
    const token = await loginOrCreate(`loaduser${i}`, 'pass');
    tokens.push(token);
  }

  return { tokens, roundUuid, apiUrl: API };
}
