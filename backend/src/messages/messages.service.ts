import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const AUTHOR_SELECT = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
  school: true,
} as const;

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(hackathonId: number, page: number, limit: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where: { hackathonId },
        include: { author: { select: AUTHOR_SELECT } },
        orderBy: { sentAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.message.count({ where: { hackathonId } }),
    ]);

    return {
      items: items.reverse(),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async create(hackathonId: number, dto: CreateMessageDto, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, createdById: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    await this.assertCanPost(hackathon.id, hackathon.createdById, actor);

    return this.prisma.message.create({
      data: {
        hackathonId,
        authorId: actor.id,
        message: dto.message,
      },
      include: { author: { select: AUTHOR_SELECT } },
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    const message = await this.prisma.message.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        hackathon: { select: { createdById: true } },
      },
    });

    if (!message) {
      throw new NotFoundException('Message introuvable');
    }

    const isAuthor = message.authorId === actor.id;
    const isManager =
      actor.role === UserRole.admin ||
      message.hackathon.createdById === actor.id;

    if (!isAuthor && !isManager) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres messages',
      );
    }

    await this.prisma.message.delete({ where: { id } });
  }

  private async assertCanPost(
    hackathonId: number,
    creatorId: number,
    actor: Actor,
  ): Promise<void> {
    if (actor.role === UserRole.admin || creatorId === actor.id) {
      return;
    }

    const participation = await this.prisma.hackathonParticipant.findUnique({
      where: {
        userId_hackathonId: { userId: actor.id, hackathonId },
      },
      select: { id: true },
    });

    if (!participation) {
      throw new ForbiddenException(
        'Seuls les participants de ce hackathon peuvent écrire dans le chat',
      );
    }
  }
}
