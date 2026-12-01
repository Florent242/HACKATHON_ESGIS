import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DashboardService } from './dashboard.service';
import { QueryHackersDto } from './dto/query-hackers.dto';

class QueryTopHackersDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

@ApiTags('hackers')
@Controller('hackers')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class HackersController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Annuaire des hackers avec leurs points' })
  async findAll(@Query() query: QueryHackersDto) {
    return {
      success: true,
      ...(await this.dashboardService.hackers(query)),
    };
  }

  @Get('top')
  @ApiOperation({ summary: 'Top hackers de la plateforme' })
  async top(@Query() query: QueryTopHackersDto) {
    return {
      success: true,
      hackers: await this.dashboardService.topHackers(query.limit),
    };
  }
}
