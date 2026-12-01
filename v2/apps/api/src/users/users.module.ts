import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DashboardService } from './dashboard.service';
import { HackersController } from './hackers.controller';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController, HackersController],
  providers: [UsersService, DashboardService],
  exports: [UsersService, DashboardService],
})
export class UsersModule {}
