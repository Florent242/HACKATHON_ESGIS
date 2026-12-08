/*
  Warnings:

  - A unique constraint covering the columns `[invitation_code]` on the table `teams` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `teams` ADD COLUMN `invitation_code` VARCHAR(32) NULL;

-- CreateTable
CREATE TABLE `teams_adhesions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `teams_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `leader_id` INTEGER NULL,
    `status` ENUM('pending', 'validated', 'rejected') NOT NULL DEFAULT 'pending',
    `type` VARCHAR(50) NULL,
    `joined_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `teams_adhesions_user_id_idx`(`user_id`),
    INDEX `teams_adhesions_status_idx`(`status`),
    UNIQUE INDEX `teams_adhesions_teams_id_user_id_key`(`teams_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_attachments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `project_id` INTEGER NOT NULL,
    `uploaded_by` INTEGER NOT NULL,
    `original_name` VARCHAR(255) NOT NULL,
    `stored_name` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(127) NOT NULL,
    `size` INTEGER NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `project_attachments_project_id_idx`(`project_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `teams_invitation_code_key` ON `teams`(`invitation_code`);

-- AddForeignKey
ALTER TABLE `teams_adhesions` ADD CONSTRAINT `teams_adhesions_teams_id_fkey` FOREIGN KEY (`teams_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `teams_adhesions` ADD CONSTRAINT `teams_adhesions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `teams_adhesions` ADD CONSTRAINT `teams_adhesions_leader_id_fkey` FOREIGN KEY (`leader_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_attachments` ADD CONSTRAINT `project_attachments_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_attachments` ADD CONSTRAINT `project_attachments_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
