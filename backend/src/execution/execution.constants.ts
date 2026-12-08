export const CODE_EXECUTION_QUEUE = 'code-execution';
export const CODE_EXECUTION_JOB = 'run';

/** Job de maintenance : purge des exécutions anciennes. */
export const CODE_EXECUTION_PURGE_JOB = 'purge';

/** Identifiant du planificateur BullMQ (idempotent entre instances). */
export const CODE_EXECUTION_PURGE_SCHEDULER = 'purge-code-executions';

/** Charge utile du job : l'identifiant de la ligne `code_executions`. */
export interface CodeExecutionJob {
  executionId: number;
}

/** Charge utile de la file : exécution ou job de maintenance sans données. */
export type CodeExecutionQueueJob = CodeExecutionJob | Record<string, never>;

/** Nombre maximum d'exécutions simultanées par processus worker. */
export const CODE_EXECUTION_CONCURRENCY = 2;

/** Rétention par défaut des exécutions (jours). */
export const CODE_EXECUTION_DEFAULT_RETENTION_DAYS = 30;

/** Fréquence par défaut de la purge (heures). */
export const CODE_EXECUTION_DEFAULT_PURGE_INTERVAL_HOURS = 6;
