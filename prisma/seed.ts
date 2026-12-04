import { PrismaClient } from "@prisma/client"
import { amenityOptions } from "../src/data/catalog"
import { states, cities, colleges } from "../src/data/locations"
import { demoProperties } from "../src/data/demo"
import { hashPassword } from "../src/lib/passwords"

const db = new PrismaClient()

async function seed() {
  const demo = process.env.STUDENTPG_SEED_DEMO === "1"
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://unset")
  if (demo && (process.env.NODE_ENV === "production" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || !["/studentpg_demo", "/studentpg_qa"].includes(url.pathname))) {
    throw new Error("Use a local studentpg_demo or studentpg_qa database to seed demo data.")
  }
  const password = process.env.STUDENTPG_SEED_PASSWORD
  if (demo && (!password || password.length < 12)) throw new Error("A 12-character or longer STUDENTPG_SEED_PASSWORD is required for demo accounts.")
  const cityIds = new Map<string, string>()
  const collegeIds = new Map<string, string>()
  const stateIds = new Map<string, string>()
  for (const name of states) {
    const row = await db.state.upsert({ where: { name }, create: { name }, update: {} })
    stateIds.set(name, row.id)
  }
  for (const city of cities) {
    const stateId = stateIds.get(city.state)!
    const district = await db.district.upsert({ where: { stateId_name: { stateId, name: city.district } }, create: { stateId, name: city.district }, update: {} })
    const row = await db.city.upsert({ where: { districtId_name: { districtId: district.id, name: city.name } }, create: { districtId: district.id, name: city.name }, update: {} })
    cityIds.set(city.name, row.id)
  }
  for (const college of colleges) {
    const cityId = cityIds.get(college.city)!
    const row = await db.college.upsert({ where: { cityId_name: { cityId, name: college.name } }, create: { cityId, name: college.name }, update: {} })
    collegeIds.set(college.name, row.id)
  }
  for (const name of amenityOptions) await db.amenity.upsert({ where: { name }, create: { name }, update: {} })

  const adminEmail = process.env.STUDENTPG_ADMIN_EMAIL?.trim().toLowerCase()
  const adminPassword = process.env.STUDENTPG_ADMIN_PASSWORD
  if (adminEmail || adminPassword) {
    if (!adminEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail) || !adminPassword || adminPassword.length < 16 || adminPassword.length > 128) {
      throw new Error("Administrator provisioning requires a valid email and a password between 16 and 128 characters.")
    }
    const existing = await db.user.findUnique({ where: { email: adminEmail } })
    if (existing && existing.role !== "ADMIN") throw new Error("Administrator email already belongs to a non-admin account.")
    if (!existing) await db.user.create({ data: { email: adminEmail, name: "Administrator", password: await hashPassword(adminPassword), role: "ADMIN" } })
  }

  if (!demo || !password) return
  const demoOwner = await db.user.upsert({
    where: { email: "demo-owner@studentpg.test" }, update: {},
    create: { email: "demo-owner@studentpg.test", name: "Demo Owner", password: await hashPassword(password), role: "OWNER", owner: { create: { status: "APPROVED" } } },
  })
  await db.user.upsert({
    where: { email: "demo-student@studentpg.test" }, update: {},
    create: { email: "demo-student@studentpg.test", name: "Demo Student", password: await hashPassword(password), role: "STUDENT", profile: { create: { under18: false } } },
  })
  const amenities = await db.amenity.findMany()
  for (const pg of demoProperties) {
    const existing = await db.pG.findUnique({ where: { id: pg.id }, select: { id: true, demo: true } })
    if (existing?.demo === false) throw new Error("Demo property identifier collides with a genuine listing.")
    if (existing) continue
    await db.pG.create({ data: {
      id: pg.id, ownerId: demoOwner.id, cityId: cityIds.get(pg.city)!, collegeId: pg.college ? collegeIds.get(pg.college) : undefined,
      name: pg.name, category: pg.category, locality: pg.locality, address: pg.address, description: pg.description,
      food: pg.food, meals: pg.meals, rules: pg.rules, demo: true, status: "PUBLISHED",
      createdAt: new Date(pg.created), updatedAt: new Date(pg.updated),
      images: { create: pg.images.map((image) => ({ type: "BEDROOM", externalPath: image.src, label: image.label })) },
      amenities: { create: amenities.filter((amenity) => pg.amenities.includes(amenity.name)).map(({ id }) => ({ amenityId: id })) },
      rooms: { create: pg.rooms.map(({ id, sharing, beds, ...charges }) => ({
        id, sharing, pricing: { create: charges }, availability: { create: { available: beds } },
      })) },
    } })
  }
}

seed().finally(() => db.$disconnect()).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed failed.")
  process.exitCode = 1
})
