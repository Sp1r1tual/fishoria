-- AlterTable: add daily login tracking columns to player_profiles
ALTER TABLE "player_profiles" ADD COLUMN "lastLoginAt" TIMESTAMP(3);
ALTER TABLE "player_profiles" ADD COLUMN "consecutiveDays" INTEGER NOT NULL DEFAULT 0;
