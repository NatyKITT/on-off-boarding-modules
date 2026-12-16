-- DropForeignKey
ALTER TABLE `MedicalExamSignedFile` DROP FOREIGN KEY `MedicalExamSignedFile_onboardingId_fkey`;

-- AlterTable
ALTER TABLE `EmployeeOnboarding` ADD COLUMN `medicalExamSignedAt` DATETIME(3) NULL,
    ADD COLUMN `medicalExamSignedByName` VARCHAR(191) NULL;

-- DropTable
DROP TABLE `MedicalExamSignedFile`;

