import { database } from "@/lib/db"
import { readSession } from "@/lib/session"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await readSession()
  if (!session || !["ADMIN", "OWNER"].includes(session.user.role)) return new Response(null, { status: 404 })
  const { id } = await params
  const image = await database().pGImage.findFirst({
    where: { id, pg: session.user.role === "OWNER" ? { ownerId: session.user.id } : undefined },
    select: { content: true },
  })
  if (!image?.content) return new Response(null, { status: 404 })
  return new Response(Buffer.from(image.content), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } })
}
