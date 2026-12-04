-- Prisma writes session timestamps as UTC. The existing raw rate limiter used
-- PostgreSQL's session time zone when casting a timestamp with time zone.
ALTER TABLE "Session" ALTER COLUMN "expiresAt"
TYPE TIMESTAMPTZ(3) USING ("expiresAt" AT TIME ZONE 'UTC');

ALTER TABLE "RateLimit" ALTER COLUMN "expiresAt"
TYPE TIMESTAMPTZ(3) USING ("expiresAt" AT TIME ZONE current_setting('TimeZone'));
