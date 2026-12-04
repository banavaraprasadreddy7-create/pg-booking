import { Prisma, PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const batchSize = 1000
const maxBatches = 100

async function prune(table: "Session" | "RateLimit", key: "digest" | "key", cutoff: Date) {
  const tableName = table === "Session" ? Prisma.sql`"Session"` : Prisma.sql`"RateLimit"`
  const keyName = key === "digest" ? Prisma.sql`"digest"` : Prisma.sql`"key"`
  let total = 0
  for (let batch = 0; batch < maxBatches; batch++) {
    const deleted = await db.$executeRaw`
      WITH expired AS (
        SELECT ${keyName} FROM ${tableName}
        WHERE "expiresAt" <= ${cutoff}
        ORDER BY "expiresAt" LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      )
      DELETE FROM ${tableName} entry USING expired WHERE entry.${keyName} = expired.${keyName}
    `
    total += deleted
    if (deleted < batchSize) break
  }
  return total
}

async function run() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before pruning expired records.")
  const cutoff = new Date()
  const [sessions, limits] = await Promise.all([prune("Session", "digest", cutoff), prune("RateLimit", "key", cutoff)])
  console.log(`Removed ${sessions} expired sessions and ${limits} expired rate-limit records.`)
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Expired records could not be pruned.")
  process.exitCode = 1
}).finally(() => db.$disconnect())
