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
import { CreateResourceDto } from './dto/create-resource.dto';
import { QueryResourcesDto } from './dto/query-resources.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';
import { ResourcesService } from './resources.service';

@ApiTags('resources')
@Controller()
export class ResourcesController {
  constructor(private readonly resourcesService: ResourcesService) {}

  @Get('hackathons/:hackathonId/resources')
  @ApiOperation({ summary: "Ressources d'un hackathon (public)" })
  async findAll(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Query() query: QueryResourcesDto,
  ) {
    return {
      success: true,
      ...(await this.resourcesService.findAll(hackathonId, query)),
    };
  }

  @Post('hackathons/:hackathonId/resources')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Créer une ressource (organisateur/admin)' })
  @ApiResponse({ status: 201, description: 'Ressource créée' })
  async create(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Body() dto: CreateResourceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      resource: await this.resourcesService.create(hackathonId, dto, user),
    };
  }

  @Get('resources/:id')
  @ApiOperation({ summary: "Détail d'une ressource (public)" })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      resource: await this.resourcesService.findOne(id),
    };
  }

  @Patch('resources/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mettre à jour une ressource' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResourceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      resource: await this.resourcesService.update(id, dto, user),
    };
  }

  @Delete('resources/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer une ressource' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.resourcesService.remove(id, user);
  }
}
