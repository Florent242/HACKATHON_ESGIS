import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../common/storage/storage.service';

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

@Injectable()
export class UploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async updateAvatar(userId: number, file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu');
    }
    if (!IMAGE_MIME.has(file.mimetype)) {
      throw new BadRequestException(
        'Format non supporté. Utilisez JPEG, PNG, WEBP ou GIF.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, profilePicture: true },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    const stored = await this.storage.save({
      buffer: file.buffer,
      originalName: file.originalname,
      mimetype: file.mimetype,
      folder: 'avatars',
    });

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { profilePicture: stored.url },
      select: {
        id: true,
        username: true,
        profilePicture: true,
      },
    });

    // L'ancien avatar n'est supprimé qu'après la mise à jour réussie.
    if (user.profilePicture) {
      await this.storage.remove(user.profilePicture);
    }

    return updated;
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
      throw new BadRequestException(
        'Format non supporté. Utilisez PDF, ZIP, Office, image ou texte.',
      );
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, team: { select: { leaderId: true } } },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    if (actor.role !== UserRole.admin && project.team.leaderId !== actor.id) {
      throw new ForbiddenException(
        "Seul le leader de l'équipe ou un administrateur peut déposer un livrable",
      );
    }

    const stored = await this.storage.save({
      buffer: file.buffer,
      originalName: file.originalname,
      mimetype: file.mimetype,
      folder: 'deliverables',
    });

    return this.prisma.projectAttachment.create({
      data: {
        projectId,
        uploadedById: actor.id,
        originalName: file.originalname,
        storedName: stored.key,
        mimeType: file.mimetype,
        size: file.size,
        url: stored.url,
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
    await this.storage.remove(attachment.url);
  }
}
