import { z } from "zod"
import { getPropertiesByIds } from "@/lib/catalog"

const identifiers = z.array(z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/)).min(1).max(12)

export async function GET(request: Request) {
  const input = identifiers.safeParse(new URL(request.url).searchParams.getAll("id"))
  if (!input.success) return Response.json({ error: "Choose up to 12 listings." }, { status: 400 })
  try {
    const properties = await getPropertiesByIds([...new Set(input.data)])
    return Response.json(properties, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return Response.json({ error: "Listings could not be loaded." }, { status: 503 })
  }
}
