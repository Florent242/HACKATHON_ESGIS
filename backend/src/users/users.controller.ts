import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DashboardService } from './dashboard.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Mon profil complet' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return {
      success: true,
      user: await this.usersService.findMe(user.id),
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Mettre à jour mon profil' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateUserDto,
  ) {
    return {
      success: true,
      user: await this.usersService.updateMe(user.id, dto),
    };
  }

  @Get()
  @Roles(UserRole.admin)
  @ApiOperation({ summary: 'Lister les utilisateurs (admin)' })
  async findAll(@Query() query: PaginationQueryDto) {
    return {
      success: true,
      ...(await this.usersService.findAll(query.page, query.limit)),
    };
  }

  @Get(':id/dashboard')
  @ApiOperation({ summary: 'Données du tableau de bord (soi-même ou admin)' })
  async dashboard(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return { success: true, data: await this.dashboardService.dashboard(id) };
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Statistiques du participant (soi-même ou admin)' })
  async stats(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return { success: true, data: await this.dashboardService.stats(id) };
  }

  @Get(':id/hackathons')
  @ApiOperation({ summary: 'Hackathons du participant' })
  async hackathons(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.hackathons(id),
    };
  }

  @Get(':id/current-hackathons')
  @ApiOperation({ summary: 'Hackathons en cours du participant' })
  async currentHackathons(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.currentHackathons(id),
    };
  }

  @Get(':id/teams')
  @ApiOperation({ summary: "Équipes du participant" })
  async teams(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return { success: true, data: await this.dashboardService.teams(id) };
  }

  @Get(':id/projects')
  @ApiOperation({ summary: 'Projets du participant' })
  async projects(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return { success: true, data: await this.dashboardService.projects(id) };
  }

  @Get(':id/current-challenges')
  @ApiOperation({ summary: 'Challenges en cours du participant' })
  async currentChallenges(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.currentChallenges(id),
    };
  }

  @Get(':id/ongoing-challenges')
  @ApiOperation({ summary: 'Challenges en cours du participant' })
  async ongoingChallenges(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.ongoingChallenges(id),
    };
  }

  @Get(':id/completed-challenges')
  @ApiOperation({ summary: 'Challenges terminés du participant' })
  async completedChallenges(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.completedChallenges(id),
    };
  }

  @Get(':id/recent-activities')
  @ApiOperation({ summary: 'Activités récentes du participant' })
  async recentActivities(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      data: await this.dashboardService.recentActivities(id),
    };
  }

  @Get(':id/activities')
  @ApiOperation({ summary: 'Historique complet des activités du participant' })
  async activities(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return {
      success: true,
      ...(await this.dashboardService.allActivities(
        id,
        query.page,
        query.limit,
      )),
    };
  }

  @Get(':id/next-event')
  @ApiOperation({ summary: 'Prochain évènement du participant' })
  async nextEvent(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.dashboardService.assertAccess(id, user);
    return { success: true, data: await this.dashboardService.nextEvent(id) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Voir un profil (soi-même ou admin)' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      user: await this.usersService.findOne(id, user),
    };
  }
}
