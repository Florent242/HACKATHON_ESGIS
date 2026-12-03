import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { UserRole } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CodeRunnerService } from './code-runner.service';
import {
  CODE_EXECUTION_JOB,
  CODE_EXECUTION_QUEUE,
  CodeExecutionJob,
} from './execution.constants';
import { ExecuteCodeDto } from './dto/execute-code.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const LIST_LIMIT_MAX = 50;

/**
 * Exécution de code asynchrone.
 *
 * Le contrôleur dépose un job BullMQ et répond immédiatement avec l'identifiant
 * de l'exécution ; le worker (même processus ou processus dédié) interroge
 * Judge0/Piston et met à jour la ligne `code_executions`.
 */
@Injectable()
export class ExecutionService {
  private readonly logger = new Logger(ExecutionService.name);
  private readonly dailyQuota: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: CodeRunnerService,
    private readonly config: ConfigService,
    @InjectQueue(CODE_EXECUTION_QUEUE)
    private readonly queue: Queue<CodeExecutionJob>,
  ) {
    this.dailyQuota = this.config.get<number>('EXECUTION_DAILY_QUOTA', 50);
  }

  languages() {
    return { ...this.runner.languages(), dailyQuota: this.dailyQuota };
  }

  async enqueue(actor: Actor, dto: ExecuteCodeDto) {
    if (!this.runner.isConfigured()) {
      throw new ServiceUnavailableException(
        "Aucun moteur d'exécution configuré. Renseignez JUDGE0_URL ou PISTON_URL.",
      );
    }

    const quota = await this.quota(actor);
    if (quota.remaining <= 0) {
      throw new HttpException(
        `Quota quotidien atteint (${this.dailyQuota} exécutions). Réessayez après ${quota.resetsAt.toISOString()}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const execution = await this.prisma.codeExecution.create({
      data: {
        userId: actor.id,
        language: dto.language,
        sourceCode: dto.sourceCode,
        stdin: dto.stdin,
        status: 'queued',
      },
      select: this.detailSelect(),
    });

    try {
      // `maxRetriesPerRequest: null` est requis par BullMQ : sans Redis,
      // `add` attendrait indéfiniment. On borne donc l'attente.
      await this.withTimeout(
        this.queue.add(
          CODE_EXECUTION_JOB,
          { executionId: execution.id },
          {
            jobId: `exec-${execution.id}`,
            attempts: 1,
            removeOnComplete: { age: 3_600, count: 200 },
            removeOnFail: { age: 86_400, count: 500 },
          },
        ),
        5_000,
      );
    } catch (error) {
      this.logger.error(
        `File d'exécution indisponible : ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.prisma.codeExecution.update({
        where: { id: execution.id },
        data: {
          status: 'failed',
          error: "File d'exécution indisponible (Redis).",
          finishedAt: new Date(),
        },
      });
      throw new ServiceUnavailableException(
        "Le service d'exécution est momentanément indisponible.",
      );
    }

    return execution;
  }

  async findOne(id: number, actor: Actor) {
    const execution = await this.prisma.codeExecution.findUnique({
      where: { id },
      select: this.detailSelect(),
    });

    if (!execution) {
      throw new NotFoundException('Exécution introuvable');
    }

    if (actor.role !== UserRole.admin && execution.userId !== actor.id) {
      throw new ForbiddenException(
        "Vous ne pouvez consulter que vos propres exécutions",
      );
    }

    return execution;
  }

  async history(actor: Actor, limit = 20) {
    const take = Math.min(Math.max(limit, 1), LIST_LIMIT_MAX);

    const items = await this.prisma.codeExecution.findMany({
      where: { userId: actor.id },
      select: {
        id: true,
        language: true,
        status: true,
        exitCode: true,
        durationMs: true,
        provider: true,
        createdAt: true,
        finishedAt: true,
      },
      orderBy: { id: 'desc' },
      take,
    });

    return { items, limit: take };
  }

  async quota(actor: Actor) {
    const since = this.startOfDayUtc();
    const used = await this.prisma.codeExecution.count({
      where: { userId: actor.id, createdAt: { gte: since } },
    });

    return {
      dailyQuota: this.dailyQuota,
      used,
      remaining: Math.max(this.dailyQuota - used, 0),
      resetsAt: new Date(since.getTime() + 24 * 60 * 60 * 1000),
    };
  }

  private async withTimeout<T>(
    promise: Promise<T>,
    ms: number,
  ): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`délai dépassé (${ms} ms)`)),
            ms,
          );
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private startOfDayUtc(): Date {
    const now = new Date();
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
  }

  private detailSelect() {
    return {
      id: true,
      userId: true,
      language: true,
      sourceCode: true,
      stdin: true,
      status: true,
      stdout: true,
      stderr: true,
      output: true,
      exitCode: true,
      durationMs: true,
      provider: true,
      error: true,
      createdAt: true,
      finishedAt: true,
    } as const;
  }
}
