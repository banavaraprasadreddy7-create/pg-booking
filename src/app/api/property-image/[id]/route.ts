import { database, databaseEnabled } from "@/lib/db"
import { published } from "@/lib/catalog"

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!databaseEnabled) return new Response(null, { status: 404 })
  const { id } = await params
  const image = await database().pGImage.findFirst({
    where: { id, pg: { ...published, demo: false } },
    select: { content: true },
  })
  if (!image?.content) return new Response(null, { status: 404 })
  return new Response(Buffer.from(image.content), { headers: {
    "Content-Type": "image/webp", "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
  } })
}
