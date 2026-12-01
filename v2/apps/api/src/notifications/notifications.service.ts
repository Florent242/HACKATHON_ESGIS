import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, message: string) {
    return this.prisma.notification.create({
      data: { userId, message },
    });
  }

  async createMany(userIds: number[], message: string): Promise<void> {
    const unique = [...new Set(userIds)];
    if (!unique.length) {
      return;
    }

    await this.prisma.notification.createMany({
      data: unique.map((userId) => ({ userId, message })),
    });
  }

  async list(userId: number, page: number, limit: number, unread?: boolean) {
    const where: Prisma.NotificationWhereInput = { userId };
    if (unread) {
      where.readStatus = false;
    }

    const skip = (page - 1) * limit;

    const [items, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, readStatus: false },
      }),
    ]);

    return {
      items,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async markRead(id: number, userId: number) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!notification) {
      throw new NotFoundException('Notification introuvable');
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException('Cette notification ne vous appartient pas');
    }

    return this.prisma.notification.update({
      where: { id },
      data: { readStatus: true },
    });
  }

  async markAllRead(userId: number): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readStatus: false },
      data: { readStatus: true },
    });

    return result.count;
  }

  async remove(id: number, userId: number): Promise<void> {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!notification) {
      throw new NotFoundException('Notification introuvable');
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException('Cette notification ne vous appartient pas');
    }

    await this.prisma.notification.delete({ where: { id } });
  }
}
