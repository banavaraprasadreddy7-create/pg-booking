import { Prisma } from "@prisma/client"
import { database, databaseEnabled } from "./db"
import { getDemoCatalog, getPropertiesByIds, published } from "./catalog"
import { matchingRooms, matchingFoods, PAGE_SIZE, searchCatalog, type Filters } from "./search"

const sort: Record<Filters["sort"], Prisma.Sql> = {
  recommended: Prisma.sql`"verifiedAt" DESC NULLS LAST, "updatedAt" DESC, id ASC`,
  "price-asc": Prisma.sql`rent ASC NULLS LAST, id ASC`,
  "price-desc": Prisma.sql`rent DESC NULLS LAST, id ASC`,
  rating: Prisma.sql`overall DESC NULLS LAST, id ASC`,
  distance: Prisma.sql`distance ASC NULLS LAST, id ASC`,
  recent: Prisma.sql`"createdAt" DESC, id ASC`,
}

const score = (key: "overall" | "food" | "maintenance") => Prisma.sql`
  AVG(CASE WHEN review.ratings->>(${key}::text) IN ('1', '2', '3', '4', '5') THEN (review.ratings->>(${key}::text))::integer END)
`

async function findMatchingIds(filter: Filters) {
  const criteria: Prisma.Sql[] = [
    Prisma.sql`pg.status = 'PUBLISHED' AND pg.demo = ${published.demo} AND owner.status = 'APPROVED' AND account.suspended = false`,
  ]
  if (filter.state) criteria.push(Prisma.sql`lower(state.name) = lower(${filter.state})`)
  if (filter.district) criteria.push(Prisma.sql`lower(district.name) = lower(${filter.district})`)
  if (filter.city) criteria.push(Prisma.sql`lower(city.name) = lower(${filter.city})`)
  if (filter.college) criteria.push(Prisma.sql`lower(college.name) = lower(${filter.college})`)
  if (filter.locality) criteria.push(Prisma.sql`strpos(lower(pg.locality), lower(${filter.locality})) > 0`)
  if (filter.category) criteria.push(Prisma.sql`pg.category = ${filter.category}`)
  if (filter.food) criteria.push(Prisma.sql`pg.food IN (${Prisma.join(matchingFoods(filter.food))})`)
  if (filter.included) criteria.push(Prisma.sql`pg.food <> 'No meals'`)
  if (filter.verified) criteria.push(Prisma.sql`pg."verifiedAt" IS NOT NULL`)
  if (filter.maxDistance) criteria.push(Prisma.sql`pg.distance <= ${filter.maxDistance}`)
  for (const word of filter.q.split(/\s+/).filter(Boolean)) {
    criteria.push(Prisma.sql`strpos(lower(concat_ws(' ', pg.name, city.name, district.name, pg.locality, college.name)), lower(${word})) > 0`)
  }
  for (const amenity of new Set(filter.amenities)) {
    criteria.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "PGAmenity" pa JOIN "Amenity" a ON a.id = pa."amenityId"
      WHERE pa."pgId" = pg.id AND a.name = ${amenity}
    )`)
  }
  const rooms: Prisma.Sql[] = [Prisma.sql`room."pgId" = pg.id AND room.active`]
  if (filter.sharing) rooms.push(Prisma.sql`room.sharing = ${filter.sharing}`)
  if (filter.min) rooms.push(Prisma.sql`price.rent >= ${filter.min}`)
  if (filter.max) rooms.push(Prisma.sql`price.rent <= ${filter.max}`)
  if (filter.included) rooms.push(Prisma.sql`price."foodCharge" = 0`)
  if (filter.available) rooms.push(Prisma.sql`availability.available > 0`)
  const needsRooms = rooms.length > 1 || filter.sort === "price-asc" || filter.sort === "price-desc"
  if (rooms.length > 1) criteria.push(Prisma.sql`room_match.rent IS NOT NULL`)

  const needsRatings = filter.overall || filter.foodRating || filter.maintenance || filter.sort === "rating"
  if (filter.overall) criteria.push(Prisma.sql`rating.overall >= ${filter.overall}`)
  if (filter.foodRating) criteria.push(Prisma.sql`rating.food >= ${filter.foodRating}`)
  if (filter.maintenance) criteria.push(Prisma.sql`rating.maintenance >= ${filter.maintenance}`)

  const [result] = await database().$queryRaw<{ total: number; page: number; ids: string[] }[]>`
    WITH matches AS (
      SELECT pg.id, pg."verifiedAt", pg."updatedAt", pg."createdAt", pg.distance
        ${needsRooms ? Prisma.sql`, room_match.rent` : Prisma.empty}
        ${needsRatings ? Prisma.sql`, rating.overall` : Prisma.empty}
      FROM "PG" pg
      JOIN "OwnerProfile" owner ON owner."userId" = pg."ownerId"
      JOIN "User" account ON account.id = owner."userId"
      JOIN "City" city ON city.id = pg."cityId"
      JOIN "District" district ON district.id = city."districtId"
      JOIN "State" state ON state.id = district."stateId"
      LEFT JOIN "College" college ON college.id = pg."collegeId"
      ${needsRooms ? Prisma.sql`LEFT JOIN LATERAL (
        SELECT MIN(price.rent) AS rent FROM "RoomType" room
        JOIN "Pricing" price ON price."roomId" = room.id
        ${filter.available ? Prisma.sql`JOIN "RoomAvailability" availability ON availability."roomId" = room.id` : Prisma.empty}
        WHERE ${Prisma.join(rooms, " AND ")}
      ) room_match ON TRUE` : Prisma.empty}
      ${needsRatings ? Prisma.sql`LEFT JOIN LATERAL (
        SELECT ${score("overall")} AS overall, ${score("food")} AS food, ${score("maintenance")} AS maintenance
        FROM "Review" review WHERE review."pgId" = pg.id AND review.status = 'APPROVED'
      ) rating ON TRUE` : Prisma.empty}
      WHERE ${Prisma.join(criteria, " AND ")}
    ), pagination AS (
      SELECT COUNT(*)::integer AS total,
        LEAST(${filter.page}::integer, GREATEST(1, CEIL(COUNT(*)::numeric / ${PAGE_SIZE})::integer)) AS page
      FROM matches
    )
    SELECT total, page, ARRAY(
      SELECT id FROM matches ORDER BY ${sort[filter.sort]}
      OFFSET ((pagination.page - 1) * ${PAGE_SIZE}) LIMIT ${PAGE_SIZE}
    ) AS ids FROM pagination
  `
  return result
}

export async function getCatalogPage(filter: Filters) {
  if (!databaseEnabled) {
    const matches = searchCatalog(getDemoCatalog(), filter)
    const page = Math.min(filter.page, Math.max(1, Math.ceil(matches.length / PAGE_SIZE)))
    return {
      total: matches.length, page,
      properties: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((property) => ({ ...property, rooms: matchingRooms(property, filter) })),
    }
  }
  const { total, page, ids } = await findMatchingIds(filter)
  const properties = await getPropertiesByIds(ids)
  return { total, page, properties: properties.map((property) => ({ ...property, rooms: matchingRooms(property, filter) })) }
}
