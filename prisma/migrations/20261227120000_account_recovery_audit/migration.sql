-- CreateEnum
CREATE TYPE "AuthTokenType" AS ENUM ('PASSWORD_RESET', 'EMAIL_VERIFICATION');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('PROFESSIONAL_APPROVED', 'PROFESSIONAL_REJECTED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "AuthTokenType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "requestId" TEXT,
    "targetName" TEXT NOT NULL,
    "targetCref" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthToken_userId_type_idx" ON "AuthToken"("userId", "type");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ProfessionalProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Decisoes tomadas antes da trilha existir entram com a data e o responsavel ja registrados.
INSERT INTO "AuditLog" ("id", "action", "actorId", "actorName", "requestId", "targetName", "targetCref", "reason", "createdAt")
SELECT 'hist-' || p."id",
       CASE WHEN p."verificationStatus" = 'APPROVED' THEN 'PROFESSIONAL_APPROVED'::"AuditAction" ELSE 'PROFESSIONAL_REJECTED'::"AuditAction" END,
       u."id",
       COALESCE(u."name", 'Não registrado'),
       p."id",
       p."fullName",
       p."crefNumber" || '/' || p."crefState",
       p."rejectionReason",
       p."reviewedAt"
FROM "ProfessionalProfile" AS p
LEFT JOIN "User" AS u ON u."id" = p."reviewedById"
WHERE p."reviewedAt" IS NOT NULL AND p."verificationStatus" IN ('APPROVED', 'REJECTED');
