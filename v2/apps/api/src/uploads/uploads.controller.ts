import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { randomBytes } from 'node:crypto';
import { extname } from 'node:path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { getUploadDir } from '../common/utils/upload-path';
import { UploadsService } from './uploads.service';

const storage = diskStorage({
  destination: (_req, _file, callback) => {
    try {
      callback(null, getUploadDir());
    } catch (error) {
      callback(error as Error, '');
    }
  },
  filename: (_req, file, callback) => {
    const extension = extname(file.originalname).slice(0, 12);
    callback(null, `${Date.now()}-${randomBytes(8).toString('hex')}${extension}`);
  },
});

@ApiTags('uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('uploads/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Mettre à jour mon avatar (2 Mo max)' })
  async avatar(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      user: await this.uploadsService.updateAvatar(user.id, file),
    };
  }

  @Post('projects/:projectId/attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Déposer un livrable de projet (20 Mo max)' })
  async attach(
    @Param('projectId', ParseIntPipe) projectId: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      attachment: await this.uploadsService.addProjectAttachment(
        projectId,
        user,
        file,
      ),
    };
  }

  @Get('projects/:projectId/attachments')
  @ApiOperation({ summary: "Lister les livrables d'un projet" })
  async list(@Param('projectId', ParseIntPipe) projectId: number) {
    return {
      success: true,
      attachments: await this.uploadsService.listProjectAttachments(projectId),
    };
  }

  @Delete('attachments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un livrable' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.uploadsService.removeAttachment(id, user);
  }
}
