import {
  Controller, Get, Post, Param, Body,
  UseGuards, Req, Inject,
  ForbiddenException, BadRequestException, NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  RoundsResponse, RoundResponse, RoundWithResultsResponse,
  TapRequest, TapResponse, CreateRoundResponse,
  RoundWithScore, RoundWithResults,
} from '@roundsquares/contract';
import { IRoundService, ROUND_SERVICE } from './interfaces/round.service.interface';
import { IScoreService, SCORE_SERVICE } from './interfaces/score.service.interface';

interface JwtUser { username: string; sub: string; role: string }

@Controller()
export class GamesController {
  constructor(
    @Inject(ROUND_SERVICE) private readonly roundService: IRoundService,
    @Inject(SCORE_SERVICE) private readonly scoreService: IScoreService,
  ) {}

  @Get('rounds')
  @UseGuards(AuthGuard('jwt'))
  async getAllRounds(): Promise<RoundsResponse> {
    return this.roundService.getAllRounds() as unknown as RoundsResponse;
  }

  @Get('round/:uuid')
  @UseGuards(AuthGuard('jwt'))
  async getRound(
    @Param('uuid') uuid: string,
    @Req() req: { user: JwtUser },
  ): Promise<RoundResponse | RoundWithResultsResponse> {
    const round = await this.roundService.getRoundByUuid(uuid);
    if (!round) throw new NotFoundException('Round not found');

    const scoreRecord = await this.scoreService.getOrCreateScore(req.user.sub, uuid);
    const currentUserScore = this.scoreService.scoreFromTapsCount(scoreRecord.taps);

    const base: RoundWithScore = { round: round as any, currentUserScore };

    if (this.roundService.isRoundFinished(round)) {
      const summary = await this.roundService.getRoundSummary(uuid);
      const result: RoundWithResults = {
        ...base,
        totalScore: summary.totalScore,
        bestPlayer: summary.bestPlayer,
        currentUserScore,
      };
      return result;
    }

    return base;
  }

  @Post('tap')
  @UseGuards(AuthGuard('jwt'))
  async tap(
    @Body() body: TapRequest,
    @Req() req: { user: JwtUser },
  ): Promise<TapResponse> {
    if (!body.uuid) throw new BadRequestException('UUID is required');
    const result = await this.scoreService.processTap(req.user.sub, body.uuid, req.user.role);
    return { message: 'tap performed', score: result.score };
  }

  @Post('round')
  @UseGuards(AuthGuard('jwt'))
  async createRound(@Req() req: { user: JwtUser }): Promise<CreateRoundResponse> {
    if (req.user.role !== 'admin') throw new ForbiddenException('Only admin users can create rounds');
    const round = await this.roundService.createRound();
    return round as unknown as CreateRoundResponse;
  }
}
