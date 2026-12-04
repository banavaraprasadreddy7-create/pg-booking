const accountPages = new Set(["/profile", "/bookings", "/visits", "/my-reviews", "/notifications"])

export function returnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n]/.test(value)) return
  const url = new URL(value, "https://studentpg.invalid")
  if (accountPages.has(url.pathname)) return url.pathname + url.search
  if (!/^\/pg\/[a-zA-Z0-9_-]{1,90}\/request$/.test(url.pathname)) return
  const review = url.searchParams.get("review")
  return review && /^[a-zA-Z0-9_-]{1,90}$/.test(review) ? `${url.pathname}?review=${review}` : url.pathname
}
