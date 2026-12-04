import { HttpException, Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CodeRunnerService } from './code-runner.service';
import {
  CODE_EXECUTION_CONCURRENCY,
  CODE_EXECUTION_PURGE_JOB,
  CODE_EXECUTION_QUEUE,
  CodeExecutionJob,
  CodeExecutionQueueJob,
} from './execution.constants';
import { ExecutionService } from './execution.service';

/**
 * Worker BullMQ : consomme les jobs d'exécution et met à jour la base.
 *
 * Le worker tourne dans le processus API par défaut. Pour l'isoler, lancer une
 * seconde instance avec `EXECUTION_WORKER_ONLY=true` (voir README) ou dédier
 * un service au même code.
 */
@Processor(CODE_EXECUTION_QUEUE, { concurrency: CODE_EXECUTION_CONCURRENCY })
export class ExecutionProcessor extends WorkerHost {
  private readonly logger = new Logger(ExecutionProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: CodeRunnerService,
    private readonly executions: ExecutionService,
  ) {
    super();
  }

  async process(job: Job<CodeExecutionQueueJob>): Promise<void> {
    if (job.name === CODE_EXECUTION_PURGE_JOB) {
      const { deleted, cutoff, retentionDays } =
        await this.executions.purgeExpiredExecutions();
      this.logger.log(
        `Purge : ${deleted} exécution(s) antérieure(s) au ${cutoff.toISOString()} (rétention ${retentionDays} j)`,
      );
      return;
    }

    const { executionId } = job.data;

    const execution = await this.prisma.codeExecution.findUnique({
      where: { id: executionId },
      select: {
        id: true,
        language: true,
        sourceCode: true,
        stdin: true,
      },
    });

    if (!execution) {
      this.logger.warn(`Exécution #${executionId} introuvable, job ignoré`);
      return;
    }

    // Idempotence : un job rejoué ne doit pas réexécuter un code déjà traité.
    const claimed = await this.prisma.codeExecution.updateMany({
      where: { id: executionId, status: 'queued' },
      data: { status: 'running' },
    });

    if (claimed.count === 0) {
      this.logger.warn(`Exécution #${executionId} déjà traitée, job ignoré`);
      return;
    }

    const startedAt = Date.now();

    try {
      const result = await this.runner.run({
        language: execution.language as never,
        sourceCode: execution.sourceCode,
        stdin: execution.stdin ?? undefined,
      });

      await this.prisma.codeExecution.update({
        where: { id: executionId },
        data: {
          status: 'completed',
          stdout: result.stdout,
          stderr: result.stderr,
          output: result.output,
          exitCode: result.exitCode,
          provider: result.provider,
          durationMs: Date.now() - startedAt,
          finishedAt: new Date(),
        },
      });
    } catch (error) {
      const message = this.errorMessage(error);
      this.logger.warn(`Exécution #${executionId} en échec : ${message}`);

      await this.prisma.codeExecution.update({
        where: { id: executionId },
        data: {
          status: 'failed',
          error: message,
          durationMs: Date.now() - startedAt,
          finishedAt: new Date(),
        },
      });

      throw error;
    }
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpException) {
      return error.message;
    }
    if (error instanceof Error) {
      return error.name === 'TimeoutError'
        ? "Délai d'exécution dépassé"
        : error.message;
    }
    return String(error);
  }
}
