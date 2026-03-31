import { Round } from '@prisma/client';

export const ROUND_SERVICE = Symbol('ROUND_SERVICE');

export interface RoundSummary {
  totalScore: number;
  bestPlayer: { username: string; score: number } | null;
}

export interface IRoundService {
  getAllRounds(): Promise<Round[]>;
  getRoundByUuid(uuid: string): Promise<Round | null>;
  createRound(): Promise<Round>;
  isRoundFinished(round: Round): boolean;
  getRoundSummary(roundUuid: string): Promise<RoundSummary>;
}
