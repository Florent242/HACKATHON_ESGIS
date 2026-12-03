export const CODE_EXECUTION_QUEUE = 'code-execution';
export const CODE_EXECUTION_JOB = 'run';

/** Charge utile du job : l'identifiant de la ligne `code_executions`. */
export interface CodeExecutionJob {
  executionId: number;
}

/** Nombre maximum d'exécutions simultanées par processus worker. */
export const CODE_EXECUTION_CONCURRENCY = 2;
