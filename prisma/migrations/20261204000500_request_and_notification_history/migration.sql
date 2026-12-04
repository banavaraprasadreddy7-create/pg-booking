ALTER TABLE "Notification" ADD COLUMN "href" TEXT;
ALTER TABLE "VisitRequest" ADD COLUMN "guardianInvolved" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BookingRequest" ADD COLUMN "guardianConfirmedAt" TIMESTAMP(3);

CREATE INDEX "Notification_userId_readAt_idx" ON "Notification" ("userId", "readAt");
CREATE INDEX "BookingRequest_userId_createdAt_idx" ON "BookingRequest" ("userId", "createdAt");
CREATE INDEX "VisitRequest_userId_createdAt_idx" ON "VisitRequest" ("userId", "createdAt");
