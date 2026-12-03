import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { ExecuteCodeDto } from './dto/execute-code.dto';
import { ExecutionService } from './execution.service';

@ApiTags('execution')
@Controller('execute')
export class ExecutionController {
  constructor(private readonly executionService: ExecutionService) {}

  @Get('languages')
  @ApiOperation({ summary: "Langages d'exécution disponibles" })
  languages() {
    return { success: true, ...this.executionService.languages() };
  }

  @Get('quota')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Quota d'exécution restant pour aujourd'hui" })
  async quota(@CurrentUser() user: AuthenticatedUser) {
    return { success: true, ...(await this.executionService.quota(user)) };
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiOperation({ summary: 'Historique de mes exécutions' })
  async history(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    const { items, limit: applied } = await this.executionService.history(
      user,
      limit,
    );
    return { success: true, items, limit: applied };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Statut et résultat d'une exécution" })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      execution: await this.executionService.findOne(id, user),
    };
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Déposer une exécution de code (asynchrone, 202)',
    description:
      "Le code part dans la file BullMQ. Interroger GET /api/execute/:id pour le résultat.",
  })
  async execute(
    @Body() dto: ExecuteCodeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      execution: await this.executionService.enqueue(user, dto),
    };
  }
}
