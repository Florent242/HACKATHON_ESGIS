import { Injectable } from '@nestjs/common';
import { UserRole, UserStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActivityContext,
  ActivityLogService,
} from '../common/services/activity-log.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async submit(dto: CreateContactDto, context: ActivityContext) {
    const recipients = await this.prisma.user.findMany({
      where: {
        role: { in: [UserRole.admin, UserRole.organizer] },
        status: UserStatus.active,
      },
      select: { id: true },
    });

    await this.notifications.createMany(
      recipients.map((recipient) => recipient.id),
      `Nouveau message de contact de ${dto.name} (${dto.email}) : ${dto.subject}`,
    );

    await this.activityLog.log(
      'contact.message',
      `Message de contact de ${dto.name} (${dto.email}) : ${dto.subject}`,
      context,
      {
        name: dto.name,
        email: dto.email,
        subject: dto.subject,
        message: dto.message,
      },
    );

    return { received: true };
  }
}
