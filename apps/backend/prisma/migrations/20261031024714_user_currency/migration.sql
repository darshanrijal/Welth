-- AlterTable
ALTER TABLE "user" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'NPR',
ADD COLUMN     "isOnboardingComplete" BOOLEAN NOT NULL DEFAULT false;
