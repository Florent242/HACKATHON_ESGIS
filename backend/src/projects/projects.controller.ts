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
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { QueryProjectsDto } from './dto/query-projects.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { UpdateProjectStatusDto } from './dto/update-project-status.dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les projets (public)' })
  async findAll(@Query() query: QueryProjectsDto) {
    return {
      success: true,
      ...(await this.projectsService.findAll(query)),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un projet (public)" })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      project: await this.projectsService.findOne(id),
    };
  }

  @Get(':id/evaluations')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Évaluations d'un projet" })
  async listEvaluations(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      evaluations: await this.projectsService.listEvaluations(id),
    };
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soumettre un projet (leader d’équipe)' })
  @ApiResponse({ status: 201, description: 'Projet créé' })
  async create(
    @Body() dto: CreateProjectDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      project: await this.projectsService.create(dto, user),
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mettre à jour un projet (leader/admin)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      project: await this.projectsService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer un projet (leader/admin)' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.projectsService.remove(id, user);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Changer le statut d’un projet (admin)' })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProjectStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      project: await this.projectsService.updateStatus(id, dto.status, user.id),
    };
  }

  @Post(':id/evaluations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.judge, UserRole.admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Évaluer un projet (juge/admin)' })
  @ApiResponse({ status: 201, description: 'Évaluation enregistrée' })
  async addEvaluation(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateEvaluationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      ...(await this.projectsService.addEvaluation(id, dto, user)),
    };
  }
}
