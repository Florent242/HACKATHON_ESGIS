import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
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

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Exécuter du code (challenges dev)' })
  async execute(@Body() dto: ExecuteCodeDto) {
    return {
      success: true,
      result: await this.executionService.execute(dto),
    };
  }
}
