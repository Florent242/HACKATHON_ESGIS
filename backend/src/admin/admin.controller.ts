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
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  QueryAdminListDto,
  QueryAdminResourcesDto,
  QueryAdminSubmissionsDto,
  UpdateHackathonStatusDto,
} from './dto/admin-query.dto';
import { QueryAdminUsersDto } from './dto/query-admin-users.dto';
import { UpdateRoleDto, UpdateUserStatusDto } from './dto/update-role.dto';

class QueryActivityDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  @IsOptional()
  @IsIn(['info', 'warning', 'error'])
  level?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Statistiques globales de la plateforme' })
  async stats() {
    return { success: true, ...(await this.adminService.stats()) };
  }

  @Get('users')
  @ApiOperation({ summary: 'Lister les utilisateurs (filtres rôle/statut/recherche)' })
  async users(@Query() query: QueryAdminUsersDto) {
    return { success: true, ...(await this.adminService.users(query)) };
  }

  @Patch('users/:id/role')
  @ApiOperation({ summary: "Changer le rôle d'un utilisateur" })
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      user: await this.adminService.updateRole(id, dto.role, user.id),
    };
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Activer ou désactiver un utilisateur' })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      user: await this.adminService.updateUserStatus(
        id,
        dto.status,
        user.id,
      ),
    };
  }

  @Get('judges')
  @ApiOperation({ summary: 'Lister les juges' })
  async judges(@Query() query: QueryAdminListDto) {
    return { success: true, ...(await this.adminService.judges(query)) };
  }

  @Get('hackathons')
  @ApiOperation({ summary: 'Lister tous les hackathons' })
  async hackathons(@Query() query: QueryAdminListDto) {
    return { success: true, ...(await this.adminService.hackathons(query)) };
  }

  @Patch('hackathons/:id/status')
  @ApiOperation({ summary: "Changer le statut d'un hackathon" })
  async updateHackathonStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHackathonStatusDto,
  ) {
    return {
      success: true,
      hackathon: await this.adminService.updateHackathonStatus(id, dto.status),
    };
  }

  @Get('hackathons/:id/stats')
  @ApiOperation({ summary: "Statistiques d'un hackathon" })
  async hackathonStats(@Param('id', ParseIntPipe) id: number) {
    return { success: true, ...(await this.adminService.hackathonStats(id)) };
  }

  @Get('challenges')
  @ApiOperation({ summary: 'Lister tous les challenges' })
  async challenges(@Query() query: QueryAdminListDto) {
    return { success: true, ...(await this.adminService.challenges(query)) };
  }

  @Get('challenges/:id/stats')
  @ApiOperation({ summary: "Statistiques d'un challenge" })
  async challengeStats(@Param('id', ParseIntPipe) id: number) {
    return { success: true, ...(await this.adminService.challengeStats(id)) };
  }

  @Get('teams')
  @ApiOperation({ summary: 'Lister toutes les équipes' })
  async teams(@Query() query: QueryAdminListDto) {
    return { success: true, ...(await this.adminService.teams(query)) };
  }

  @Get('submissions')
  @ApiOperation({ summary: 'Lister toutes les soumissions' })
  async submissions(@Query() query: QueryAdminSubmissionsDto) {
    return {
      success: true,
      ...(await this.adminService.submissions(query)),
    };
  }

  @Get('resources')
  @ApiOperation({ summary: 'Lister toutes les ressources' })
  async resources(@Query() query: QueryAdminResourcesDto) {
    return { success: true, ...(await this.adminService.resources(query)) };
  }

  @Get('activity')
  @ApiOperation({ summary: "Journal d'activité de la plateforme" })
  async activity(@Query() query: QueryActivityDto) {
    return {
      success: true,
      ...(await this.adminService.activity(
        query.page,
        query.limit,
        query.userId,
        query.level,
        query.search,
      )),
    };
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Alertes administrateur (soumissions et demandes en attente)' })
  async notifications() {
    return {
      success: true,
      ...(await this.adminService.notifications()),
    };
  }
}
