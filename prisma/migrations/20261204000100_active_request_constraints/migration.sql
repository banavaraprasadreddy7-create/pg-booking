CREATE UNIQUE INDEX "VisitRequest_one_active_per_pg"
ON "VisitRequest" ("userId", "pgId")
WHERE "status" IN ('PENDING', 'ACCEPTED');

CREATE UNIQUE INDEX "BookingRequest_one_active_per_pg"
ON "BookingRequest" ("userId", "pgId")
WHERE "status" IN ('PENDING', 'ACCEPTED');

ALTER TABLE "RoomAvailability"
ADD CONSTRAINT "RoomAvailability_nonnegative" CHECK ("available" >= 0);
