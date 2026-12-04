import { createHash } from "node:crypto"
import { database } from "@/lib/db"

export async function allowAttempts(key: string, limit: number, windowMs: number) {
  const digest = createHash("sha256").update(key).digest("hex")
  const now = new Date()
  const expires = new Date(now.getTime() + windowMs)
  const [{ count }] = await database().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${digest}, 1, ${expires})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RateLimit"."count" + 1, ${limit + 1}) END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END
    RETURNING "count"
  `
  return count <= limit
}
