import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { unlink } from 'node:fs/promises';
import { PrismaService } from '../prisma/prisma.service';
import { resolveUploadFile } from '../common/utils/upload-path';

export interface Actor {
  id: number;
  role: UserRole;
}

const IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const DELIVERABLE_MIME = new Set([
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ...IMAGE_MIME,
]);

function publicUrl(file: Express.Multer.File): string {
  return `/uploads/${file.filename}`;
}

@Injectable()
export class UploadsService {
  constructor(private readonly prisma: PrismaService) {}

  async updateAvatar(userId: number, file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu');
    }
    if (!IMAGE_MIME.has(file.mimetype)) {
      await this.safeUnlink(file.path);
      throw new BadRequestException(
        'Format non supporté. Utilisez JPEG, PNG, WEBP ou GIF.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, profilePicture: true },
    });

    if (!user) {
      await this.safeUnlink(file.path);
      throw new NotFoundException('Utilisateur introuvable');
    }

    // Nettoie l'ancien avatar local s'il existe.
    if (user.profilePicture?.startsWith('/uploads/')) {
      await this.safeUnlink(
        resolveUploadFile(user.profilePicture.replace('/uploads/', '')),
      );
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { profilePicture: publicUrl(file) },
      select: {
        id: true,
        username: true,
        profilePicture: true,
      },
    });
  }

  async addProjectAttachment(
    projectId: number,
    actor: Actor,
    file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu');
    }
    if (!DELIVERABLE_MIME.has(file.mimetype)) {
      await this.safeUnlink(file.path);
      throw new BadRequestException(
        'Format non supporté. Utilisez PDF, ZIP, Office, image ou texte.',
      );
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, team: { select: { leaderId: true } } },
    });

    if (!project) {
      await this.safeUnlink(file.path);
      throw new NotFoundException('Projet introuvable');
    }

    if (
      actor.role !== UserRole.admin &&
      project.team.leaderId !== actor.id
    ) {
      await this.safeUnlink(file.path);
      throw new ForbiddenException(
        "Seul le leader de l'équipe ou un administrateur peut déposer un livrable",
      );
    }

    return this.prisma.projectAttachment.create({
      data: {
        projectId,
        uploadedById: actor.id,
        originalName: file.originalname,
        storedName: file.filename,
        mimeType: file.mimetype,
        size: file.size,
        url: publicUrl(file),
      },
    });
  }

  async listProjectAttachments(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    return this.prisma.projectAttachment.findMany({
      where: { projectId },
      include: {
        uploadedBy: {
          select: { id: true, username: true, fullname: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removeAttachment(id: number, actor: Actor): Promise<void> {
    const attachment = await this.prisma.projectAttachment.findUnique({
      where: { id },
      include: {
        project: { select: { team: { select: { leaderId: true } } } },
      },
    });

    if (!attachment) {
      throw new NotFoundException('Livrable introuvable');
    }

    if (
      actor.role !== UserRole.admin &&
      attachment.project.team.leaderId !== actor.id &&
      attachment.uploadedById !== actor.id
    ) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres livrables',
      );
    }

    await this.prisma.projectAttachment.delete({ where: { id } });
    await this.safeUnlink(resolveUploadFile(attachment.storedName));
  }

  private async safeUnlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch {
      // Fichier déjà absent : rien à faire.
    }
  }
}
