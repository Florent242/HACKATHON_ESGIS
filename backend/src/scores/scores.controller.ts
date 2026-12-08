import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ScoresService } from './scores.service';

class QueryLeaderboardDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  phaseId?: number;
}

@ApiTags('scores')
@Controller('scores')
export class ScoresController {
  constructor(private readonly scoresService: ScoresService) {}

  @Get(':hackathonId/phases')
  @ApiOperation({ summary: "Scores enregistrés par phase d'un hackathon" })
  async phases(@Param('hackathonId', ParseIntPipe) hackathonId: number) {
    return {
      success: true,
      ...(await this.scoresService.phases(hackathonId)),
    };
  }

  @Get(':hackathonId/leaderboard')
  @ApiOperation({ summary: "Classement des équipes (global ou par phase)" })
  async leaderboard(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Query() query: QueryLeaderboardDto,
  ) {
    return {
      success: true,
      ...(await this.scoresService.leaderboard(hackathonId, query.phaseId)),
    };
  }

  @Post(':hackathonId/phases/:phaseId/recompute')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Recalculer les scores figés d’une phase' })
  async recompute(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Param('phaseId', ParseIntPipe) phaseId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      ...(await this.scoresService.recompute(hackathonId, phaseId, user)),
    };
  }
}
