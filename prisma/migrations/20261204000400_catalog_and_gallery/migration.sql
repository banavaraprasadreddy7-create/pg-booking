ALTER TABLE "PGImage" ADD COLUMN "cover" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "PGImage_one_cover_per_property"
ON "PGImage" ("pgId") WHERE "cover";

CREATE INDEX "PG_status_demo_createdAt_idx" ON "PG" ("status", "demo", "createdAt");
CREATE INDEX "PG_collegeId_idx" ON "PG" ("collegeId");
