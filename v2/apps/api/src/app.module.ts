import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { ChallengesModule } from './challenges/challenges.module';
import { ActivityLogModule } from './common/services/activity-log.service';
import { ContactModule } from './contact/contact.module';
import { MailModule } from './common/mail/mail.service';
import { StorageModule } from './common/storage/storage.module';
import { validateEnv } from './config/env.validation';
import { ExecutionModule } from './execution/execution.module';
import { HackathonsModule } from './hackathons/hackathons.module';
import { MessagesModule } from './messages/messages.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PhasesModule } from './phases/phases.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { ResourcesModule } from './resources/resources.module';
import { ScoresModule } from './scores/scores.module';
import { TeamsModule } from './teams/teams.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.get<string>('REDIS_URL', 'redis://localhost:6379'),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 300,
      },
    ]),
    PrismaModule,
    MailModule,
    StorageModule,
    ActivityLogModule,
    AuthModule,
    UsersModule,
    HackathonsModule,
    TeamsModule,
    ChallengesModule,
    ProjectsModule,
    PhasesModule,
    ResourcesModule,
    NotificationsModule,
    ContactModule,
    ScoresModule,
    ExecutionModule,
    MessagesModule,
    UploadsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
