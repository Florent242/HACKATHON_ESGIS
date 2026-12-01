import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';

@ApiTags('messages')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get('hackathons/:hackathonId/messages')
  @ApiOperation({ summary: "Messages d'un hackathon" })
  async list(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Query() query: PaginationQueryDto,
  ) {
    return {
      success: true,
      ...(await this.messagesService.list(
        hackathonId,
        query.page,
        query.limit,
      )),
    };
  }

  @Post('hackathons/:hackathonId/messages')
  @ApiOperation({ summary: "Écrire un message (participants)" })
  async create(
    @Param('hackathonId', ParseIntPipe) hackathonId: number,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      message: await this.messagesService.create(hackathonId, dto, user),
    };
  }

  @Delete('messages/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Supprimer un message (auteur/admin/organisateur)" })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.messagesService.remove(id, user);
  }
}
