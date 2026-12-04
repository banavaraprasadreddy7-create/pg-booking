"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { published } from "@/lib/catalog"
import { database } from "@/lib/db"
import { requireSession } from "@/lib/session"

export async function setFavourite(id: string, save: boolean) {
  const { user } = await requireSession()
  if (!z.string().min(1).max(90).safeParse(id).success || typeof save !== "boolean") return false
  const db = database()
  if (save) {
    const property = await db.pG.findFirst({ where: { ...published, id, demo: false }, select: { id: true } })
    if (!property) return false
    await db.favourite.upsert({ where: { userId_pgId: { userId: user.id, pgId: id } }, update: {}, create: { userId: user.id, pgId: id } })
  } else {
    await db.favourite.deleteMany({ where: { userId: user.id, pgId: id } })
  }
  revalidatePath("/favourites")
  return true
}
