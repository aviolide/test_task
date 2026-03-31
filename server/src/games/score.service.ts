import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Score } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IScoreService } from './interfaces/score.service.interface';

@Injectable()
export class ScoreService implements IScoreService {
  constructor(private readonly prisma: PrismaService) {}

  scoreFromTapsCount(taps: number): number {
    return Math.floor(taps / 11) * 9 + taps;
  }

  async getOrCreateScore(userId: string, roundUuid: string): Promise<Score> {
    return this.prisma.score.upsert({
      where: { user_round: { user: userId, round: roundUuid } },
      create: { user: userId, round: roundUuid, taps: 0 },
      update: {},
    });
  }

  async processTap(
    userId: string,
    roundUuid: string,
    role: string,
  ): Promise<{ score: number }> {
    if (role === 'nikita') {
      return { score: 0 };
    }

    return this.prisma.$transaction(async (tx) => {
      const round = await tx.round.findUnique({
        where: { uuid: roundUuid },
        select: {
          uuid: true,
          start_datetime: true,
          end_datetime: true,
        },
      });

      if (!round) {
        throw new NotFoundException('Round not found');
      }

      const now = new Date();
      if (now < round.start_datetime || now > round.end_datetime) {
        throw new BadRequestException('Round is not active');
      }

      const rows = await tx.$queryRaw<Array<{ taps: bigint }>>(Prisma.sql`
        INSERT INTO "scores" ("user", "round", "taps")
        VALUES (${userId}, ${roundUuid}, 1)
        ON CONFLICT ("user", "round")
        DO UPDATE SET "taps" = "scores"."taps" + 1
        RETURNING "taps"
      `);

      const taps = Number(rows[0]?.taps ?? 0);
      return { score: this.scoreFromTapsCount(taps) };
    });
  }
}