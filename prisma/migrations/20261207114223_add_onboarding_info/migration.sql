-- AlterTable
ALTER TABLE `EmployeeOnboarding` ADD COLUMN `isOfficial` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `onboardingInfoData` JSON NULL,
    ADD COLUMN `onboardingInfoSentAt` DATETIME(3) NULL,
    ADD COLUMN `onboardingInfoSentBy` VARCHAR(191) NULL;
