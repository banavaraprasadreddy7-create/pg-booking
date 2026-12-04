import { createHash, randomBytes } from "node:crypto"
import type { Role } from "@prisma/client"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"
import { database, databaseEnabled } from "@/lib/db"
import { returnPath } from "@/lib/return-path"

const lifetime = 7 * 24 * 60 * 60
const secure = process.env.NODE_ENV === "production"
const cookieName = secure ? "__Host-studentpg-session" : "studentpg-session"
const digest = (token: string) => createHash("sha256").update(token).digest("hex")

export const readSession = cache(async () => {
  if (!databaseEnabled) return null
  const token = (await cookies()).get(cookieName)?.value
  if (!token || !/^[\da-f]{64}$/.test(token)) return null
  const session = await database().session.findUnique({
    where: { digest: digest(token) },
    select: {
      expiresAt: true,
      user: { select: { id: true, email: true, name: true, role: true, suspended: true, profile: true, owner: { select: { status: true } } } },
    },
  })
  return !session || session.expiresAt <= new Date() || session.user.suspended ? null : session
})

export async function requireSession(role?: Role, next?: string) {
  const session = await readSession()
  if (!session) {
    const destination = returnPath(next)
    redirect(destination ? `/login?${new URLSearchParams({ next: destination })}` : "/login")
  }
  if (role && session.user.role !== role) redirect("/profile")
  return session
}

export async function makeSession(userId: string) {
  const jar = await cookies()
  const oldToken = jar.get(cookieName)?.value
  if (oldToken) await database().session.deleteMany({ where: { digest: digest(oldToken) } })
  const token = randomBytes(32).toString("hex")
  await database().session.create({ data: { userId, digest: digest(token), expiresAt: new Date(Date.now() + lifetime * 1000) } })
  jar.set(cookieName, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: lifetime })
}

export async function removeSession() {
  const jar = await cookies()
  const token = jar.get(cookieName)?.value
  if (token && databaseEnabled) await database().session.deleteMany({ where: { digest: digest(token) } })
  jar.delete(cookieName)
}
