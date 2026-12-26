-- DropIndex
DROP INDEX "gear_items_itemId_idx";

-- DropIndex
DROP INDEX "gear_items_itemType_idx";

-- AlterTable: add updatedAt with DEFAULT for existing rows, then drop default
ALTER TABLE "lake_statistics" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW();
ALTER TABLE "lake_statistics" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "consumable_items_profileId_idx" ON "consumable_items"("profileId");

-- CreateIndex
CREATE INDEX "gear_items_profileId_itemType_idx" ON "gear_items"("profileId", "itemType");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expiresAt_idx" ON "password_reset_tokens"("expiresAt");

-- CreateIndex
CREATE INDEX "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");

-- DropForeignKey
ALTER TABLE "user_bans" DROP CONSTRAINT "user_bans_bannedById_fkey";

-- AddForeignKey
ALTER TABLE "user_bans" ADD CONSTRAINT "user_bans_bannedById_fkey" FOREIGN KEY ("bannedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- DropIndex
DROP INDEX "fish_catches_profileId_idx";

-- CreateIndex
CREATE INDEX "fish_catches_profileId_caughtAt_idx" ON "fish_catches"("profileId", "caughtAt");
