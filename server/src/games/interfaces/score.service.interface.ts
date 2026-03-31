import { Score } from '@prisma/client';

export const SCORE_SERVICE = Symbol('SCORE_SERVICE');

export interface IScoreService {
  getOrCreateScore(userId: string, roundUuid: string): Promise<Score>;
  processTap(userId: string, roundUuid: string, role: string): Promise<{ score: number }>;
  scoreFromTapsCount(taps: number): number;
}
