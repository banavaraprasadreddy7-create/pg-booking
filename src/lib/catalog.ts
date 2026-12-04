import { Prisma } from "@prisma/client"
import { cache } from "react"
import { demoProperties } from "@/data/demo"
import { cities, colleges, states } from "@/data/locations"
import type { Offer, Property, PublicReview, RatingKey } from "@/data/catalog"
import { database, databaseEnabled } from "@/lib/db"

const imageFields = { select: { id: true, type: true, label: true, externalPath: true }, orderBy: [{ cover: "desc" }, { createdAt: "asc" }, { id: "asc" }] } satisfies Prisma.PG$imagesArgs
const propertyFields = {
  city: { include: { district: { include: { state: true } } } },
  college: true,
  images: { ...imageFields, take: 1 },
  rooms: { where: { active: true }, include: { pricing: true, availability: true } },
  amenities: { include: { amenity: true } },
  menu: true,
  _count: { select: { reviews: { where: { status: "APPROVED" } } } },
} satisfies Prisma.PGInclude
type PropertyRow = Prisma.PGGetPayload<{ include: typeof propertyFields }>

const demoEnabled = process.env.NODE_ENV !== "production" && process.env.STUDENTPG_ALLOW_DEMO === "1"
export const published = {
  status: "PUBLISHED", demo: demoEnabled, owner: { status: "APPROVED", user: { suspended: false } },
} satisfies Prisma.PGWhereInput

export function getDemoCatalog() {
  return process.env.NODE_ENV !== "production" || process.env.STUDENTPG_ALLOW_DEMO === "1" ? demoProperties : []
}

type RatingCount = { pgId: string; key: RatingKey; score: number; votes: number }

async function toProperties(rows: PropertyRow[]): Promise<Property[]> {
  if (!rows.length) return []
  const counts = await database().$queryRaw<RatingCount[]>`
    SELECT review."pgId", rating.key, rating.value::int AS score, COUNT(*)::int AS votes
    FROM "Review" review
    CROSS JOIN LATERAL jsonb_each_text(CASE WHEN jsonb_typeof(review.ratings) = 'object' THEN review.ratings ELSE '{}'::jsonb END) rating
    WHERE review."pgId" IN (${Prisma.join(rows.map(({ id }) => id))})
      AND review.status = 'APPROVED' AND rating.value IN ('1', '2', '3', '4', '5')
    GROUP BY review."pgId", rating.key, rating.value
  `
  const metrics = new Map<string, RatingCount[]>()
  for (const row of counts) {
    const entries = metrics.get(row.pgId) ?? []
    entries.push(row)
    metrics.set(row.pgId, entries)
  }
  return rows.map((row) => {
    const totals = new Map<RatingKey, { sum: number; votes: number }>()
    const distribution: Record<number, number> = {}
    for (const entry of metrics.get(row.id) ?? []) {
      const total = totals.get(entry.key) ?? { sum: 0, votes: 0 }
      totals.set(entry.key, { sum: total.sum + entry.score * entry.votes, votes: total.votes + entry.votes })
      if (entry.key === "overall") distribution[entry.score] = entry.votes
    }
    const updated = Math.max(row.updatedAt.getTime(), ...row.rooms.map((room) => room.availability?.updatedAt.getTime() ?? 0))
    return {
      id: row.id, name: row.name, state: row.city.district.state.name, district: row.city.district.name,
      city: row.city.name, locality: row.locality, address: row.address, category: row.category,
      description: row.description, food: row.food, meals: row.meals, menu: row.menu?.text ?? null,
      images: row.images.map((image) => ({ src: image.externalPath ?? `/api/property-image/${image.id}`, label: image.label, type: image.type })),
      rooms: row.rooms.flatMap(({ id, sharing, pricing, availability }) => pricing ? [{ ...pricing, id, sharing, beds: availability?.available ?? 0 }] : []),
      amenities: row.amenities.map((item) => item.amenity.name), rules: row.rules,
      college: row.college?.name ?? null, distance: row.distance, latitude: row.latitude, longitude: row.longitude,
      nearby: row.verifiedAt ? row.nearby : null,
      demo: row.demo, verified: row.verifiedAt !== null, updated: new Date(updated).toISOString(), created: row.createdAt.toISOString(),
      reviews: [],
      reviewSummary: { count: row._count.reviews, distribution, averages: Object.fromEntries([...totals].map(([key, value]) => [key, value.sum / value.votes])) },
    }
  })
}

export async function getPropertiesByIds(ids: readonly string[]) {
  if (!ids.length) return []
  const properties = databaseEnabled ? await toProperties(await database().pG.findMany({
    where: { ...published, id: { in: [...ids] } },
    include: propertyFields,
  })) : getDemoCatalog()
  const byId = new Map(properties.map((property) => [property.id, property]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

export const REVIEWS_PER_PAGE = 10
export async function getProperty(id: string, reviewPage?: number): Promise<Property | undefined> {
  if (!databaseEnabled) return getDemoCatalog().find((property) => property.id === id)
  const row = await database().pG.findFirst({ where: { ...published, id }, include: { ...propertyFields, images: imageFields } })
  if (!row) return
  const [property] = await toProperties([row])
  if (!reviewPage || !row._count.reviews) return property

  const page = Math.min(reviewPage, Math.ceil(row._count.reviews / REVIEWS_PER_PAGE))
  const reviews = await database().review.findMany({
    where: { pgId: id, status: "APPROVED" },
    select: { id: true, ratings: true, text: true, createdAt: true, verifiedResident: true, ownerReply: true, photo: { select: { reviewId: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * REVIEWS_PER_PAGE, take: REVIEWS_PER_PAGE,
  })
  property.reviews = reviews.map((review) => ({
    id: review.id, ratings: review.ratings as PublicReview["ratings"], text: review.text, date: review.createdAt.toISOString(),
    resident: review.verifiedResident, ownerReply: review.ownerReply,
    photo: review.photo ? `/api/review-image/${review.id}` : undefined,
  }))
  return property
}

export async function getHomeCollections() {
  if (!databaseEnabled) {
    const properties = getDemoCatalog()
    return {
      recent: [...properties].sort((a, b) => b.created.localeCompare(a.created)).slice(0, 3),
      verified: properties.filter((item) => item.verified).slice(0, 3),
      affordable: properties.filter((item) => item.rooms.some((room) => room.rent <= 5000)).slice(0, 3),
    }
  }

  const featured = (where: Prisma.PGWhereInput, orderBy: Prisma.PGOrderByWithRelationInput) =>
    database().pG.findMany({ where: { ...published, ...where }, include: propertyFields, orderBy: [orderBy, { id: "asc" }], take: 3 })
      .then(toProperties)
  const [recent, verified, affordable] = await Promise.all([
    featured({}, { createdAt: "desc" }),
    featured({ verifiedAt: { not: null } }, { verifiedAt: "desc" }),
    featured({ rooms: { some: { active: true, pricing: { rent: { lte: 5000 } } } } }, { updatedAt: "desc" }),
  ])
  return { recent, verified, affordable }
}

export const getLocations = cache(async () => {
  if (!databaseEnabled) {
    const properties = getDemoCatalog()
    return {
      states,
      cities: cities.map((city) => ({ ...city, count: properties.filter((pg) => pg.city === city.name && pg.state === city.state && pg.district === city.district).length })),
      colleges: colleges.flatMap((college) => {
        const city = cities.find((entry) => entry.name === college.city)
        return city ? [{ ...college, state: city.state, district: city.district, count: properties.filter((pg) => pg.city === college.city && pg.college === college.name).length }] : []
      }),
    }
  }
  const [stateRows, cityRows, coverage] = await Promise.all([
    database().state.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
    database().city.findMany({ include: { district: { include: { state: true } }, colleges: { select: { id: true, name: true }, orderBy: { name: "asc" } } }, orderBy: { name: "asc" } }),
    database().pG.groupBy({ by: ["cityId", "collegeId"], where: published, _count: { _all: true } }),
  ])
  const cityCounts = new Map<string, number>()
  const collegeCounts = new Map<string, number>()
  for (const entry of coverage) {
    cityCounts.set(entry.cityId, (cityCounts.get(entry.cityId) ?? 0) + entry._count._all)
    if (entry.collegeId) collegeCounts.set(entry.collegeId, entry._count._all)
  }
  return {
    states: [...new Set([...states, ...stateRows.map(({ name }) => name)])].sort(),
    cities: cityRows.map(({ id, name, district }) => ({ name, district: district.name, state: district.state.name, count: cityCounts.get(id) ?? 0 })),
    colleges: cityRows.flatMap(({ name, district, colleges }) => colleges.map((college) => ({
      name: college.name, city: name, state: district.state.name, district: district.name, count: collegeCounts.get(college.id) ?? 0,
    }))),
  }
})

export type Locations = Awaited<ReturnType<typeof getLocations>>

export async function getOffers(limit?: number): Promise<Offer[]> {
  if (!databaseEnabled || demoEnabled) return []
  const now = new Date()
  const offers = await database().offer.findMany({
    where: { active: true, startsAt: { lte: now }, endsAt: { gte: now }, OR: [{ pg: null }, { pg: published }] },
    include: { pg: { select: { id: true, name: true } } }, orderBy: [{ endsAt: "asc" }, { id: "asc" }], take: limit,
  })
  return offers.map(({ id, title, description, endsAt, pg }) => ({ id, title, description, ends: endsAt.toISOString(), property: pg }))
}
