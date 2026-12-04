ALTER TABLE "RoomType" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Review" ADD COLUMN "pendingOwnerReply" TEXT;
ALTER TABLE "VerificationRequest" ADD COLUMN "decisionNotes" TEXT;
ALTER TABLE "VerificationRequest" ADD COLUMN "checkedAt" TIMESTAMP(3);
ALTER TABLE "VerificationRequest" ADD COLUMN "checkedById" TEXT;
ALTER TABLE "AuditLog" ADD COLUMN "details" TEXT;

ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_checkedById_fkey"
FOREIGN KEY ("checkedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
