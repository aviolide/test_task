import { Module } from '@nestjs/common';
import { GamesController } from './games.controller';
import { RoundService } from './round.service';
import { ScoreService } from './score.service';
import { ROUND_SERVICE } from './interfaces/round.service.interface';
import { SCORE_SERVICE } from './interfaces/score.service.interface';

@Module({
  controllers: [GamesController],
  providers: [
    ScoreService,
    RoundService,
    { provide: ROUND_SERVICE, useClass: RoundService },
    { provide: SCORE_SERVICE, useClass: ScoreService },
  ],
  exports: [ScoreService, RoundService],
})
export class GamesModule {}
