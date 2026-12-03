-- CreateTable
CREATE TABLE `code_executions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `language` VARCHAR(30) NOT NULL,
    `source_code` TEXT NOT NULL,
    `stdin` TEXT NULL,
    `status` ENUM('queued', 'running', 'completed', 'failed') NOT NULL DEFAULT 'queued',
    `stdout` TEXT NULL,
    `stderr` TEXT NULL,
    `output` TEXT NULL,
    `exit_code` INTEGER NULL,
    `duration_ms` INTEGER NULL,
    `provider` VARCHAR(20) NULL,
    `error` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `finished_at` DATETIME(3) NULL,

    INDEX `code_executions_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `code_executions_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `code_executions` ADD CONSTRAINT `code_executions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
