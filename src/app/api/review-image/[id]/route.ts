import { database, databaseEnabled } from "@/lib/db"
import { published } from "@/lib/catalog"
import { readSession } from "@/lib/session"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!databaseEnabled) return new Response(null, { status: 404 })
  const { id } = await params
  const db = database()
  const publicPhoto = await db.reviewPhoto.findFirst({
    where: { reviewId: id, review: { status: "APPROVED", pg: { ...published, demo: false } } },
    select: { content: true },
  })
  if (publicPhoto) return new Response(Buffer.from(publicPhoto.content), { headers: {
    "Content-Type": "image/webp", "Cache-Control": "public, max-age=300",
  } })
  const session = await readSession()
  if (session?.user.role !== "ADMIN") return new Response(null, { status: 404 })
  const moderationPhoto = await db.reviewPhoto.findUnique({ where: { reviewId: id }, select: { content: true } })
  return moderationPhoto ? new Response(Buffer.from(moderationPhoto.content), { headers: {
    "Content-Type": "image/webp", "Cache-Control": "private, no-store",
  } }) : new Response(null, { status: 404 })
}
