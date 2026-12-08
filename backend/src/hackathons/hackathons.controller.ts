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
import { CreateHackathonDto } from './dto/create-hackathon.dto';
import { QueryHackathonsDto } from './dto/query-hackathons.dto';
import { UpdateHackathonDto } from './dto/update-hackathon.dto';
import { HackathonsService } from './hackathons.service';

@ApiTags('hackathons')
@Controller('hackathons')
export class HackathonsController {
  constructor(private readonly hackathonsService: HackathonsService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les hackathons (public)' })
  async findAll(@Query() query: QueryHackathonsDto) {
    return {
      success: true,
      ...(await this.hackathonsService.findAll(query)),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un hackathon (public)" })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      hackathon: await this.hackathonsService.findOne(id),
    };
  }

  @Get(':id/leaderboard')
  @ApiOperation({ summary: "Classement d'un hackathon (public)" })
  async leaderboard(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      ...(await this.hackathonsService.leaderboard(id)),
    };
  }

  @Get(':id/participants')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Participants et équipes (admin/organisateur)' })
  async participants(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      participants: await this.hackathonsService.participants(id, user),
    };
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Créer un hackathon (admin/organisateur)' })
  @ApiResponse({ status: 201, description: 'Hackathon créé' })
  async create(
    @Body() dto: CreateHackathonDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      hackathon: await this.hackathonsService.create(dto, user),
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mettre à jour un hackathon (créateur/admin)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateHackathonDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      hackathon: await this.hackathonsService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer un hackathon (créateur/admin)' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.hackathonsService.remove(id, user);
  }
}
