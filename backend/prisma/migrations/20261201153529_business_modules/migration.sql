/*
  Warnings:

  - You are about to alter the column `created_by` on the `challenges` table. The data in that column could be lost. The data in that column will be cast from `VarChar(20)` to `Int`.
  - A unique constraint covering the columns `[project_id,judge_id]` on the table `evaluations` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE `teams` DROP FOREIGN KEY `teams_hackathon_id_fkey`;

-- AlterTable
ALTER TABLE `challenges` MODIFY `created_by` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `evaluations_project_id_judge_id_key` ON `evaluations`(`project_id`, `judge_id`);

-- AddForeignKey
ALTER TABLE `teams` ADD CONSTRAINT `teams_hackathon_id_fkey` FOREIGN KEY (`hackathon_id`) REFERENCES `hackathons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `challenges` ADD CONSTRAINT `challenges_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
