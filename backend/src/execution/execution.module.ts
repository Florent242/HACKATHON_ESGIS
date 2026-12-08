import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AuthModule } from '../auth/auth.module';
import { CodeRunnerService } from './code-runner.service';
import { CODE_EXECUTION_QUEUE } from './execution.constants';
import { ExecutionController } from './execution.controller';
import { ExecutionProcessor } from './execution.processor';
import { ExecutionService } from './execution.service';

@Module({
  imports: [
    AuthModule,
    BullModule.registerQueue({ name: CODE_EXECUTION_QUEUE }),
  ],
  controllers: [ExecutionController],
  providers: [CodeRunnerService, ExecutionService, ExecutionProcessor],
  exports: [ExecutionService],
})
export class ExecutionModule {}
