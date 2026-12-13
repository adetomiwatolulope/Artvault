/*
  Warnings:

  - Added the required column `openedById` to the `DisputeCase` table without a default value. This is not possible if the table is not empty.
  - Added the required column `reason` to the `DisputeCase` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "RegistrationRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- DropIndex
DROP INDEX "DisputeCase_status_idx";

-- AlterTable
ALTER TABLE "DisputeCase" ADD COLUMN     "openedById" TEXT NOT NULL,
ADD COLUMN     "priority" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reason" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "RegistrationRequest" ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "status" "RegistrationRequestStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "DisputeCase_openedById_idx" ON "DisputeCase"("openedById");

-- CreateIndex
CREATE INDEX "DisputeCase_status_priority_idx" ON "DisputeCase"("status", "priority");

-- CreateIndex
CREATE INDEX "RegistrationRequest_status_idx" ON "RegistrationRequest"("status");

-- AddForeignKey
ALTER TABLE "DisputeCase" ADD CONSTRAINT "DisputeCase_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
