import { PrismaClient } from "@prisma/client"

const singleton = globalThis as typeof globalThis & { studentpgDatabase?: PrismaClient }
export const databaseEnabled = !!process.env.DATABASE_URL

export function database() {
  if (!databaseEnabled) throw new Error("Database is not configured.")
  singleton.studentpgDatabase ??= new PrismaClient()
  return singleton.studentpgDatabase
}
