import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

function buildPrisma(): PrismaClient {
  const rawUrl = process.env.DB_URI ?? '';
  const url = new URL(rawUrl);
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '10');
  if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', '20');
  return new PrismaClient({ datasources: { db: { url: url.toString() } } });
}

const prisma = buildPrisma();

export async function cleanDatabase(): Promise<void> {
  await prisma.score.deleteMany();
  await prisma.round.deleteMany();
  await prisma.user.deleteMany();
}

export async function seedUsers(): Promise<void> {
  await prisma.user.createMany({
    data: [
      { login: 'admin', password_hash: await bcrypt.hash('admin', 10), role: 'admin' },
      { login: 'roma',  password_hash: await bcrypt.hash('roma',  10), role: 'user'  },
    ],
  });
}

export async function createActiveRound(offsetSeconds = 0): Promise<string> {
  const now = new Date();
  const round = await prisma.round.create({
    data: {
      start_datetime: new Date(now.getTime() - 10_000 + offsetSeconds * 1000),
      end_datetime:   new Date(now.getTime() + 60_000 + offsetSeconds * 1000),
      status: 'active',
    },
  });
  return round.uuid;
}

export async function createScheduledRound(): Promise<string> {
  const now = new Date();
  const round = await prisma.round.create({
    data: {
      start_datetime: new Date(now.getTime() + 120_000),
      end_datetime:   new Date(now.getTime() + 180_000),
      status: 'scheduled',
    },
  });
  return round.uuid;
}

export async function createFinishedRound(): Promise<string> {
  const now = new Date();
  const round = await prisma.round.create({
    data: {
      start_datetime: new Date(now.getTime() - 120_000),
      end_datetime:   new Date(now.getTime() - 10_000),
      status: 'finished',
    },
  });
  return round.uuid;
}

export async function getTaps(userId: string, roundUuid: string): Promise<number> {
  const score = await prisma.score.findUnique({
    where: { user_round: { user: userId, round: roundUuid } },
  });
  return score?.taps ?? 0;
}

export { prisma };
