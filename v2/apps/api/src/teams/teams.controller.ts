import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { QueryTeamsDto } from './dto/query-teams.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { TeamsService } from './teams.service';

@ApiTags('teams')
@Controller('teams')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les équipes' })
  async findAll(@Query() query: QueryTeamsDto) {
    return {
      success: true,
      ...(await this.teamsService.findAll(query)),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'une équipe et de ses membres" })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      team: await this.teamsService.findOne(id),
    };
  }

  @Post()
  @ApiOperation({ summary: 'Créer une équipe pour un hackathon' })
  @ApiResponse({ status: 201, description: 'Équipe créée' })
  async create(
    @Body() dto: CreateTeamDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      team: await this.teamsService.create(dto, user),
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: "Renommer une équipe (leader/admin)" })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTeamDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      team: await this.teamsService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une équipe (leader/admin)' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.teamsService.remove(id, user);
  }

  @Post(':id/members')
  @ApiOperation({ summary: 'Ajouter un membre par email ou username (leader/admin)' })
  async addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddTeamMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      team: await this.teamsService.addMember(id, dto, user),
    };
  }

  @Delete(':id/members/:userId')
  @ApiOperation({ summary: 'Retirer un membre (leader/admin)' })
  async removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      team: await this.teamsService.removeMember(id, userId, user),
    };
  }

  @Post(':id/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Quitter une équipe (membre non leader)" })
  async leave(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.teamsService.leave(id, user);
  }
}
