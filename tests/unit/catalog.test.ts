import { describe, expect, it } from "vitest"
import { roomCosts, rating } from "@/data/catalog"
import { demoProperties } from "@/data/demo"
import { states, cities } from "@/data/locations"
import { parseFilters, searchCatalog, queryHref } from "@/lib/search"

describe("catalogue", () => {
  it("has distinct entries for each state and union territory", () => {
    expect(new Set(states).size).toBe(36)
    expect(cities.filter((city) => city.state === "Andhra Pradesh")).toHaveLength(14)
    expect(demoProperties.every((pg) => pg.demo && !pg.verified && pg.reviews.length === 0)).toBe(true)
  })

  it("does not hide unknown costs in total prices", () => {
    const [room] = demoProperties[0].rooms
    expect(roomCosts(room)).toEqual({ monthly: null, knownMonthly: 6800, initial: null })
    expect(roomCosts({ ...room, electricity: 200 })).toEqual({ monthly: 7000, knownMonthly: 7000, initial: 12000 })
    expect(roomCosts({ ...room, electricity: 200, deposit: null }).initial).toBeNull()
  })

  it("keeps food and maintenance ratings separate and handles missing ratings", () => {
    const pg = {
      ...demoProperties[0],
      reviews: [
        { id: "one", text: "First review", date: "2026-01-01", resident: false, ownerReply: null, ratings: { overall: 5, maintenance: 3 } },
        { id: "two", text: "Second review", date: "2026-01-02", resident: false, ownerReply: null, ratings: { overall: 3, food: 2, maintenance: 5 } },
      ],
    }
    expect(rating(pg, "overall")).toBe(4)
    expect(rating(pg, "food")).toBe(2)
    expect(rating(pg, "maintenance")).toBe(4)
    expect(rating(pg, "bathroom")).toBeNull()
  })
})

describe("property search", () => {
  it("combines college, city, amenities, meal and budget filters", () => {
    const query = parseFilters({ q: "kl", amenities: ["Wi-Fi", "Drinking water"], city: "Vijayawada" })
    expect(searchCatalog(demoProperties, query)).toEqual([])
    const match = parseFilters({ q: "K L University", amenities: ["Wi-Fi", "Drinking water"], city: "Vijayawada", max: "5999", food: "Vegetarian", available: "1" })
    expect(searchCatalog(demoProperties, match).map((pg) => pg.id)).toEqual(["terracotta-house"])
  })

  it("requires all room constraints to match the same room", () => {
    const [pg] = demoProperties
    const [room] = pg.rooms
    const split = { ...pg, rooms: [{ ...room, rent: 3500, beds: 0 }, { ...room, id: "another", rent: 8500 }] }
    expect(searchCatalog([split], parseFilters({ max: "4500", available: "1" }))).toEqual([])
  })

  it("sorts by rent and omits unavailable ratings or distances from those filters", () => {
    const result = searchCatalog(demoProperties, parseFilters({ sort: "price-asc" }))
    expect(result[0].id).toBe("grove-student-rooms")
    expect(searchCatalog(demoProperties, parseFilters({ foodRating: "4" }))).toEqual([])
    expect(searchCatalog(demoProperties, parseFilters({ maxDistance: "3" }))).toEqual([])
    expect(searchCatalog(demoProperties, parseFilters({ state: "Delhi" }))).toEqual([])
  })

  it("preserves multiple amenity parameters", () => {
    expect(queryHref({ amenities: ["Wi-Fi", "Laundry"], page: "2" }, { page: undefined, sort: "recent" }))
      .toBe("/search?amenities=Wi-Fi&amenities=Laundry&sort=recent")
  })
})
