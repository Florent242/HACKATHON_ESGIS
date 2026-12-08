import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface ActivityContext {
  userId?: number;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class ActivityLogService {
  private readonly logger = new Logger(ActivityLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(
    action: string,
    description: string,
    context: ActivityContext = {},
    data?: unknown,
    level: 'info' | 'warning' | 'error' = 'info',
  ): Promise<void> {
    try {
      await this.prisma.activityLog.create({
        data: {
          userId: context.userId,
          action,
          description,
          data: data === undefined ? undefined : JSON.stringify(data),
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          level,
        },
      });
    } catch (error) {
      // Une erreur de log ne doit jamais casser la requête métier.
      this.logger.warn(
        `Échec d'écriture du log "${action}" : ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async logSecurity(
    eventType: string,
    userId: number,
    context: ActivityContext,
    details?: unknown,
  ): Promise<void> {
    try {
      await this.prisma.securityLog.create({
        data: {
          userId,
          eventType,
          ipAddress: context.ipAddress ?? 'unknown',
          userAgent: context.userAgent ?? 'unknown',
          details:
            details === undefined ? undefined : JSON.stringify(details),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Échec d'écriture du log de sécurité "${eventType}" : ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}

@Global()
@Module({
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityLogModule {}
