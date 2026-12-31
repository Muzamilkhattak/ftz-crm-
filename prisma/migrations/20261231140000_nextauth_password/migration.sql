-- The app signs in with NextAuth and reads "user"."password", but the earlier
-- migrations still created the Better Auth tables.

-- Old sessions cannot be converted; users just sign in again.
DELETE FROM "session";

-- DropForeignKey
ALTER TABLE "account" DROP CONSTRAINT "account_userId_fkey";

-- DropForeignKey
ALTER TABLE "session" DROP CONSTRAINT "session_userId_fkey";

-- DropForeignKey
ALTER TABLE "twoFactor" DROP CONSTRAINT "twoFactor_userId_fkey";

-- DropIndex
DROP INDEX "session_token_key";

-- DropIndex
DROP INDEX "session_userId_idx";

-- AlterTable
ALTER TABLE "announcement" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "leave_request" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "office_network_config" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "session" DROP COLUMN "createdAt",
DROP COLUMN "expiresAt",
DROP COLUMN "impersonatedBy",
DROP COLUMN "ipAddress",
DROP COLUMN "token",
DROP COLUMN "updatedAt",
DROP COLUMN "userAgent",
DROP COLUMN "userId",
ADD COLUMN     "expires" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "session_token" TEXT NOT NULL,
ADD COLUMN     "user_id" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "user" DROP COLUMN "emailVerified",
DROP COLUMN "twoFactorEnabled",
ADD COLUMN     "password" TEXT;

-- Keep existing password hashes before their table is dropped
UPDATE "user" SET "password" = "account"."password"
FROM "account"
WHERE "account"."userId" = "user"."id" AND "account"."providerId" = 'credential';

-- DropTable
DROP TABLE "account";

-- DropTable
DROP TABLE "rateLimit";

-- DropTable
DROP TABLE "twoFactor";

-- DropTable
DROP TABLE "verification";

-- CreateIndex
CREATE UNIQUE INDEX "session_session_token_key" ON "session"("session_token");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

