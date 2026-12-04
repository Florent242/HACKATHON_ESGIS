import { ConfigService } from '@nestjs/config';
import { ExecutionService } from './execution.service';

describe('ExecutionService — purge des exécutions', () => {
  function createService(env: Record<string, unknown> = {}) {
    const deleteMany = jest.fn().mockResolvedValue({ count: 3 });
    const queue = {
      add: jest.fn(),
      upsertJobScheduler: jest.fn().mockResolvedValue({}),
    };
    const prisma = { codeExecution: { deleteMany } };
    const runner = { languages: jest.fn().mockReturnValue({}) };

    const service = new ExecutionService(
      prisma as never,
      runner as never,
      new ConfigService({
        EXECUTION_DAILY_QUOTA: 50,
        CODE_EXECUTION_RETENTION_DAYS: 30,
        CODE_EXECUTION_PURGE_INTERVAL_HOURS: 6,
        ...env,
      }),
      queue as never,
    );

    return { service, deleteMany, queue };
  }

  it('planifie la purge périodique dans BullMQ', async () => {
    const { service, queue } = createService();

    await service.onModuleInit();

    expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
      'purge-code-executions',
      { every: 6 * 60 * 60 * 1000 },
      expect.objectContaining({ name: 'purge' }),
    );
  });

  it('ne planifie rien quand la rétention est désactivée', async () => {
    const { service, queue } = createService({
      CODE_EXECUTION_RETENTION_DAYS: 0,
    });

    await service.onModuleInit();

    expect(queue.upsertJobScheduler).not.toHaveBeenCalled();
  });

  it('supprime uniquement les exécutions terminées et anciennes', async () => {
    const { service, deleteMany } = createService({
      CODE_EXECUTION_RETENTION_DAYS: 7,
    });

    const result = await service.purgeExpiredExecutions();

    expect(result.deleted).toBe(3);
    expect(result.retentionDays).toBe(7);

    const where = deleteMany.mock.calls[0][0].where;
    expect(where.status).toEqual({ in: ['completed', 'failed'] });
    expect(where.createdAt.lt).toBeInstanceOf(Date);
    expect(where.createdAt.lt.getTime()).toBeLessThan(Date.now());
  });

  it('ne bloque pas le démarrage si Redis est indisponible', async () => {
    const { service, queue } = createService();
    queue.upsertJobScheduler.mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(service.onModuleInit()).resolves.toBeUndefined();
  });
});
