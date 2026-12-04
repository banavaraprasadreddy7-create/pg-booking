import { z } from "zod"
import { rating, type Property } from "@/data/catalog"

const cleanText = z.string().trim().max(100).catch("")
const amount = z.coerce.number().int().min(0).max(1000000).catch(0)
const threshold = z.coerce.number().min(0).max(5).catch(0)
const flag = z.literal("1").transform(() => true).catch(false)
const values = z.preprocess((value) => typeof value === "string" ? [value] : value, z.array(cleanText).max(12).catch([]))
const sorts = ["recommended", "price-asc", "price-desc", "rating", "distance", "recent"] as const
export const sortLabels: Record<typeof sorts[number], string> = {
  recommended: "Recommended", "price-asc": "Price low to high", "price-desc": "Price high to low",
  rating: "Highest rated", distance: "Nearest to college", recent: "Recently added",
}

const filterSchema = z.object({
  q: cleanText, state: cleanText, district: cleanText, city: cleanText, college: cleanText, locality: cleanText,
  category: cleanText, sharing: cleanText, food: cleanText, amenities: values, min: amount, max: amount,
  maxDistance: z.coerce.number().min(0).max(100).catch(0), overall: threshold, foodRating: threshold,
  maintenance: threshold, verified: flag, available: flag, included: flag,
  sort: z.enum(sorts).catch("recommended"), page: z.coerce.number().int().min(1).max(2_147_483_647).catch(1),
})

export type Query = Record<string, string | string[] | undefined>
export type Filters = z.infer<typeof filterSchema>
export const parseFilters = (input: Query) => filterSchema.parse(input)
export const PAGE_SIZE = 9

export function queryHref(query: Query, changes: Query = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...query, ...changes })) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item))
    else if (value) params.set(key, value)
  }
  return params.size ? `/search?${params}` : "/search"
}

export function matchingRooms(property: Property, filter: Filters) {
  return property.rooms.filter((room) =>
    (!filter.sharing || room.sharing === filter.sharing) &&
    (!filter.min || room.rent >= filter.min) &&
    (!filter.max || room.rent <= filter.max) &&
    (!filter.available || room.beds > 0) &&
    (!filter.included || (property.food !== "No meals" && room.foodCharge === 0)),
  )
}

export function matchingFoods(choice: string) {
  return choice === "Vegetarian" || choice === "Non-vegetarian" ? [choice, "Veg and non-veg"] : [choice]
}

export function searchCatalog(properties: Property[], filter: Filters) {
  const query = filter.q.toLocaleLowerCase("en-IN")
  const matchesLocation = (value: string, expected: string) => !expected || value.toLowerCase() === expected.toLowerCase()
  const roomRent = new Map<string, number>()
  const matches = properties.filter((property) => {
    const keywords = [property.name, property.city, property.district, property.locality, property.college].join(" ").toLocaleLowerCase("en-IN")
    const rooms = matchingRooms(property, filter)
    const needsRoom = !!(filter.sharing || filter.min || filter.max || filter.available || filter.included)
    roomRent.set(property.id, rooms.reduce((lowest, room) => Math.min(lowest, room.rent), Infinity))
    return (!query || query.split(/\s+/).every((term) => keywords.includes(term))) &&
      matchesLocation(property.state, filter.state) && matchesLocation(property.district, filter.district) &&
      matchesLocation(property.city, filter.city) && matchesLocation(property.college ?? "", filter.college) &&
      (!filter.locality || property.locality.toLowerCase().includes(filter.locality.toLowerCase())) &&
      (!filter.category || property.category === filter.category) && (!needsRoom || rooms.length > 0) &&
      (!filter.food || matchingFoods(filter.food).includes(property.food)) &&
      filter.amenities.every((item) => property.amenities.includes(item)) &&
      (!filter.maxDistance || (property.distance !== null && property.distance <= filter.maxDistance)) &&
      (!filter.overall || (rating(property, "overall") ?? 0) >= filter.overall) &&
      (!filter.foodRating || (rating(property, "food") ?? 0) >= filter.foodRating) &&
      (!filter.maintenance || (rating(property, "maintenance") ?? 0) >= filter.maintenance) &&
      (!filter.verified || property.verified)
  })
  const rent = (property: Property) => roomRent.get(property.id) ?? Infinity
  const missingLast = (valueA: number, valueB: number, descending = false) => {
    if (valueA === valueB) return 0
    if (valueA === Infinity) return 1
    if (valueB === Infinity) return -1
    return descending ? valueB - valueA : valueA - valueB
  }
  const sort = filter.sort
  return matches.sort((a, b) => {
    if (sort === "price-asc" || sort === "price-desc") return missingLast(rent(a), rent(b), sort === "price-desc")
    if (sort === "rating") return missingLast(rating(a, "overall") ?? Infinity, rating(b, "overall") ?? Infinity, true)
    if (sort === "distance") return missingLast(a.distance ?? Infinity, b.distance ?? Infinity)
    if (sort === "recent") return b.created.localeCompare(a.created)
    return Number(b.verified) - Number(a.verified) || b.updated.localeCompare(a.updated)
  })
}
