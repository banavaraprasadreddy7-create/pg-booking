export function pageNumber(value: unknown) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1
  const number = Number(value)
  return Number.isSafeInteger(number) ? Math.max(1, number) : 1
}
