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
import { CreatePhaseDto } from './dto/create-phase.dto';
import { QualifyUserDto } from './dto/qualify-user.dto';
import { UpdatePhaseDto } from './dto/update-phase.dto';
import { PhasesService } from './phases.service';

@ApiTags('phases')
@Controller()
export class PhasesController {
  constructor(private readonly phasesService: PhasesService) {}

  @Get('hackathons/:hackathonId/phases')
  @ApiOperation({ summary: "Lister les phases d'un hackathon (public)" })
  async findAll(@Param('hackathonId', ParseIntPipe) hackathonId: number) {
    return {
      success: true,
      phases: await this.phasesService.findAll(hackathonId),
    };
  }

  @Get('hackathons/:hackathonId/phases/active')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Phase active pour l’utilisateur connecté' })
  async active(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      ...(await this.phasesService.findActive(hackathonId, user)),
    };
  }

  @Post('hackathons/:hackathonId/phases')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Créer une phase (organisateur/admin)' })
  @ApiResponse({ status: 201, description: 'Phase créée' })
  async create(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Body() dto: CreatePhaseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      phase: await this.phasesService.create(hackathonId, dto, user),
    };
  }

  @Post('hackathons/:hackathonId/phases/:phaseId/qualify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Qualifier un utilisateur pour une phase' })
  async qualify(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Param('phaseId', ParseIntPipe) phaseId: number,
    @Body() dto: QualifyUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      qualification: await this.phasesService.qualify(
        hackathonId,
        phaseId,
        dto.userId,
        user,
      ),
    };
  }

  @Get('hackathons/:hackathonId/phases/:phaseId/qualifications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lister les qualifiés d’une phase' })
  async qualifications(
    @Param('phaseId', ParseIntPipe) phaseId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      qualifications: await this.phasesService.qualifications(
        phaseId,
        user,
      ),
    };
  }

  @Patch('phases/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mettre à jour une phase' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePhaseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      phase: await this.phasesService.update(id, dto, user),
    };
  }

  @Delete('phases/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer une phase' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.phasesService.remove(id, user);
  }
}
