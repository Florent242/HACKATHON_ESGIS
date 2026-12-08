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
import { ChallengesService } from './challenges.service';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { CreateFlagDto } from './dto/create-flag.dto';
import { QueryChallengesDto } from './dto/query-challenges.dto';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { SubmitChallengeDto } from './dto/submit-challenge.dto';
import { UpdateChallengeDto } from './dto/update-challenge.dto';
import { ValidateFlagDto } from './dto/validate-flag.dto';

@ApiTags('challenges')
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challengesService: ChallengesService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les challenges (public)' })
  async findAll(@Query() query: QueryChallengesDto) {
    return {
      success: true,
      ...(await this.challengesService.findAll(query)),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: "Détail d'un challenge (public)" })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return {
      success: true,
      challenge: await this.challengesService.findOne(id),
    };
  }

  @Get(':id/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Mes soumissions, flags validés et progression pour un challenge',
  })
  async myState(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      ...(await this.challengesService.myState(id, user)),
    };
  }

  @Post(':id/submissions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soumettre une réponse à un challenge' })
  @ApiResponse({ status: 201, description: 'Soumission enregistrée' })
  async submit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitChallengeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      submission: await this.challengesService.submit(id, dto, user),
    };
  }

  @Get(':id/submissions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer, UserRole.judge)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lister les soumissions (juge/organisateur/admin)' })
  async listSubmissions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      submissions: await this.challengesService.listSubmissions(id, user),
    };
  }

  @Patch('submissions/:submissionId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer, UserRole.judge)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Valider ou rejeter une soumission' })
  async reviewSubmission(
    @Param('submissionId', ParseIntPipe) submissionId: number,
    @Body() dto: ReviewSubmissionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      submission: await this.challengesService.reviewSubmission(
        submissionId,
        dto,
        user,
      ),
    };
  }

  @Get(':id/flags')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lister les flags avec leur valeur (organisateur)' })
  async listFlags(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      flags: await this.challengesService.listFlags(id, user),
    };
  }

  @Post(':id/flags')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Créer un flag pour un challenge' })
  @ApiResponse({ status: 201, description: 'Flag créé' })
  async createFlag(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFlagDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      flag: await this.challengesService.createFlag(id, dto, user),
    };
  }

  @Post(':id/flags/validate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Valider un flag et marquer le challenge résolu' })
  async validateFlag(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ValidateFlagDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      ...(await this.challengesService.validateFlag(id, dto, user)),
    };
  }

  @Delete(':id/flags/:flagId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer un flag (créateur/admin)' })
  async removeFlag(
    @Param('id', ParseIntPipe) id: number,
    @Param('flagId', ParseIntPipe) flagId: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.challengesService.removeFlag(id, flagId, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Créer un challenge (admin/organisateur)' })
  @ApiResponse({ status: 201, description: 'Challenge créé' })
  async create(
    @Body() dto: CreateChallengeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      challenge: await this.challengesService.create(dto, user),
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mettre à jour un challenge (créateur/admin)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateChallengeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      challenge: await this.challengesService.update(id, dto, user),
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin, UserRole.organizer)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Supprimer un challenge (créateur/admin)' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.challengesService.remove(id, user);
  }
}
