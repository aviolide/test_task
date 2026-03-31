import { Injectable } from '@nestjs/common';
import { Round } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { IRoundService, RoundSummary } from './interfaces/round.service.interface';
import { ScoreService } from './score.service';

@Injectable()
export class RoundService implements IRoundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scoreService: ScoreService,
  ) {}

  async getAllRounds(): Promise<Round[]> {
    const rounds = await this.prisma.round.findMany({ orderBy: { start_datetime: 'desc' } });
    const now = new Date();
    return rounds.map((r) => ({
      ...r,
      status: now < r.start_datetime ? 'scheduled' : now <= r.end_datetime ? 'active' : 'completed',
    }));
  }

  async getRoundByUuid(uuid: string): Promise<Round | null> {
    return this.prisma.round.findUnique({ where: { uuid } });
  }

  async createRound(): Promise<Round> {
    const now = new Date();
    const cooldownMs = parseInt(process.env.COOLDOWN_DURATION ?? '60') * 1000;
    const durationMs = parseInt(process.env.ROUND_DURATION ?? '300') * 1000;

    return this.prisma.round.create({
      data: {
        uuid: randomUUID(),
        start_datetime: new Date(now.getTime() + cooldownMs),
        end_datetime: new Date(now.getTime() + cooldownMs + durationMs),
        status: 'scheduled',
      },
    });
  }

  isRoundFinished(round: Round): boolean {
    return new Date() > round.end_datetime;
  }

  async getRoundSummary(roundUuid: string): Promise<RoundSummary> {
    const scores = await this.prisma.score.findMany({
      where: { round: roundUuid },
      include: { userRef: { select: { login: true } } },
    });

    const totalScore = scores.reduce(
      (sum, s) => sum + this.scoreService.scoreFromTapsCount(s.taps),
      0,
    );

    if (scores.length === 0) return { totalScore, bestPlayer: null };

    const best = scores.reduce((max, s) =>
      this.scoreService.scoreFromTapsCount(s.taps) > this.scoreService.scoreFromTapsCount(max.taps) ? s : max,
    );

    return {
      totalScore,
      bestPlayer: {
        username: best.userRef.login,
        score: this.scoreService.scoreFromTapsCount(best.taps),
      },
    };
  }
}
