"use server"

import { Prisma } from "@prisma/client"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { database, databaseEnabled } from "@/lib/db"
import { checkPassword, hashPassword } from "@/lib/passwords"
import { allowAttempts } from "@/lib/rate-limit"
import { makeSession, removeSession, requireSession } from "@/lib/session"
import { returnPath } from "@/lib/return-path"

const email = z.email().trim().max(254).toLowerCase()
const name = z.string().trim().min(2).max(70)
const credentials = z.object({ email, password: z.string().min(1).max(128) })
const registration = credentials.extend({
  password: z.string().min(12).max(128), name,
  age: z.enum(["adult", "minor"]), role: z.enum(["STUDENT", "OWNER"]),
})

const issue = (message: string) => ({ message, ok: false })
const unavailable = "Accounts are unavailable until a database is configured."

export async function logIn(_: unknown, form: FormData) {
  if (!databaseEnabled) return issue(unavailable)
  const input = credentials.safeParse(Object.fromEntries(form))
  if (!input.success) return issue("Enter a valid email address and password.")
  const { email, password } = input.data
  if (!await allowAttempts(`login:${email}`, 8, 15 * 60_000)) return issue("Too many attempts. Try again in 15 minutes.")
  const user = await database().user.findUnique({ where: { email } })
  const valid = await checkPassword(password, user?.password)
  if (!user || !valid || user.suspended) return issue("Email or password is incorrect.")
  await makeSession(user.id)
  redirect(returnPath(form.get("next")) ?? (user.role === "ADMIN" ? "/admin" : user.role === "OWNER" ? "/owner" : "/profile"))
}

export async function register(_: unknown, form: FormData) {
  if (!databaseEnabled) return issue(unavailable)
  const input = registration.safeParse(Object.fromEntries(form))
  if (!input.success) return issue("Check your name, email, account type, age range and password (at least 12 characters).")
  const { email, password, name, age, role } = input.data
  if (role === "OWNER" && age === "minor") return issue("Owner registration requires an adult account holder.")
  if (!await allowAttempts(`register:${email}`, 5, 60 * 60_000)) return issue("Too many attempts. Try again in one hour.")
  const hash = await hashPassword(password)
  try {
    const user = await database().user.create({ data: {
      name, email, password: hash, role, profile: { create: { under18: age === "minor" } },
      owner: role === "OWNER" ? { create: {} } : undefined,
    } })
    await makeSession(user.id)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return issue("Unable to create an account with those details. Try signing in.")
    throw error
  }
  redirect(role === "OWNER" ? "/owner" : returnPath(form.get("next")) ?? "/profile")
}

export async function signOut() { await removeSession(); redirect("/") }

export async function updateProfile(_: unknown, form: FormData) {
  const session = await requireSession()
  const nextName = name.safeParse(form.get("name"))
  if (!nextName.success) return issue("Enter a name between 2 and 70 characters.")
  await database().user.update({ where: { id: session.user.id }, data: { name: nextName.data } })
  revalidatePath("/profile")
  return { message: "Profile updated.", ok: true }
}

export async function markNotificationsRead(notificationId: string | null) {
  const { user } = await requireSession()
  if (notificationId !== null && !z.string().min(1).max(90).safeParse(notificationId).success) return issue("Choose a notification.")
  const updated = await database().notification.updateMany({
    where: { id: notificationId ?? undefined, userId: user.id, readAt: null },
    data: { readAt: new Date() },
  })
  if (notificationId && !updated.count) return issue("This notification is unavailable or already read.")
  revalidatePath("/", "layout")
  return { message: notificationId ? "Marked as read." : "All notifications marked as read.", ok: true }
}
