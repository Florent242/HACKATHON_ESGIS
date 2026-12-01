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
import { UserRole } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Mon profil complet' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return {
      success: true,
      user: await this.usersService.findMe(user.id),
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Mettre à jour mon profil' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateUserDto,
  ) {
    return {
      success: true,
      user: await this.usersService.updateMe(user.id, dto),
    };
  }

  @Get()
  @Roles(UserRole.admin)
  @ApiOperation({ summary: 'Lister les utilisateurs (admin)' })
  async findAll(@Query() query: PaginationQueryDto) {
    return {
      success: true,
      ...(await this.usersService.findAll(query.page, query.limit)),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Voir un profil (soi-même ou admin)' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      user: await this.usersService.findOne(id, user),
    };
  }
}
