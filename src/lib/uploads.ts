import sharp from "sharp"

export async function normalizePhoto(file: File): Promise<Uint8Array<ArrayBuffer> | null> {
  if (file.size < 16 || file.size > 4_000_000) return null
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 })
    const metadata = await image.metadata()
    if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format) || (metadata.pages ?? 1) !== 1) return null
    const output = await image.rotate().resize({ width: 1500, height: 1500, fit: "inside", withoutEnlargement: true }).webp({ quality: 83 }).toBuffer()
    return Uint8Array.from(output)
  } catch {
    return null
  }
}
