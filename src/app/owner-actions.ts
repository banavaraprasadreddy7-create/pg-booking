"use server"

import { PhotoType, Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { amenityOptions, categories, sharingTypes } from "@/data/catalog"
import { database } from "@/lib/db"
import { allowAttempts } from "@/lib/rate-limit"
import { requireSession } from "@/lib/session"
import { normalizePhoto } from "@/lib/uploads"

const fail = (message: string) => ({ message, ok: false })
const ok = (message: string) => ({ message, ok: true })
const id = z.string().min(1).max(90)
const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const money = z.coerce.number().int().min(0).max(1000000)
const optionalNumber = (min: number, max: number) => z.preprocess((value) => value === "" || value === null ? null : value, z.coerce.number().min(min).max(max).nullable())
const charge = z.preprocess((value) => value === "" || value === null ? null : value, money.nullable())
const foodOptions = z.enum(["Vegetarian", "Non-vegetarian", "Veg and non-veg", "No meals"])
const mealsSchema = z.array(z.enum(["Breakfast", "Lunch", "Dinner"])).max(3)
const propertyFields = z.object({
  name: text(3, 100), cityId: id, collegeId: id.or(z.literal("")).transform((value) => value || null),
  locality: text(2, 100), address: text(8, 300), description: text(20, 2000), rules: text(20, 2000),
  category: z.enum(categories), food: foodOptions,
  latitude: optionalNumber(-90, 90), longitude: optionalNumber(-180, 180), distance: optionalNumber(0, 100),
  nearby: text(0, 1200).transform((value) => value || null),
})
const roomFields = z.object({
  sharing: z.enum(sharingTypes), rent: money.min(1), available: z.coerce.number().int().min(0).max(1000),
  deposit: charge, foodCharge: charge, electricity: charge, internet: charge, laundry: charge,
  other: charge, moveInFee: charge, availabilityVersion: z.string().max(60),
})

async function getOwner() {
  const { user } = await requireSession("OWNER")
  return user.owner?.status === "APPROVED" ? user : null
}

export async function saveProperty(pgId: string | null, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const input = propertyFields.safeParse(Object.fromEntries(form))
  const amenities = z.array(z.enum(amenityOptions)).max(amenityOptions.length).safeParse(form.getAll("amenities"))
  const meals = mealsSchema.safeParse(form.getAll("meals"))
  const menu = text(0, 2000).safeParse(form.get("menu"))
  if (!input.success || !amenities.success || !meals.success || !menu.success) return fail("Check the property fields and try again.")
  if ((input.data.latitude === null) !== (input.data.longitude === null)) return fail("Enter both map coordinates or leave both blank.")
  if (input.data.distance !== null && !input.data.collegeId) return fail("Choose a college before adding a distance.")
  const db = database()
  const city = await db.city.findUnique({ where: { id: input.data.cityId }, select: { id: true } })
  const college = input.data.collegeId && await db.college.findFirst({ where: { id: input.data.collegeId, cityId: input.data.cityId }, select: { id: true } })
  if (!city || (input.data.collegeId && !college)) return fail("Choose a city and a college in that city.")
  const saved = await db.$transaction(async (tx) => {
    const data = { ...input.data, meals: input.data.food === "No meals" ? [] : [...new Set(meals.data)], status: "DRAFT" as const, verifiedAt: null }
    const listing = pgId ? await tx.pG.updateMany({ where: { id: pgId, ownerId: user.id, status: { notIn: ["SUSPENDED", "PENDING"] }, demo: false }, data })
      : await tx.pG.create({ data: { ...data, ownerId: user.id }, select: { id: true } })
    if ("count" in listing && !listing.count) return false
    const listingId = "id" in listing ? listing.id : pgId!
    await tx.pGAmenity.deleteMany({ where: { pgId: listingId } })
    for (const name of new Set(amenities.data)) {
      const amenity = await tx.amenity.upsert({ where: { name }, update: {}, create: { name } })
      await tx.pGAmenity.create({ data: { pgId: listingId, amenityId: amenity.id } })
    }
    if (menu.data && input.data.food !== "No meals") await tx.foodMenu.upsert({ where: { pgId: listingId }, update: { text: menu.data }, create: { pgId: listingId, text: menu.data } })
    else await tx.foodMenu.deleteMany({ where: { pgId: listingId } })
    await tx.verificationRequest.deleteMany({ where: { pgId: listingId } })
    return true
  })
  if (!saved) return fail("This PG cannot be edited while suspended or in review.")
  revalidatePath("/", "layout")
  return ok(pgId ? "Property updated as a draft." : "Property draft created. Open My properties to add room pricing and photos.")
}

export async function saveFoodMenu(pgId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const food = foodOptions.safeParse(form.get("food"))
  const meals = mealsSchema.safeParse(form.getAll("meals"))
  const menu = text(0, 2000).safeParse(form.get("menu"))
  if (!id.safeParse(pgId).success || !food.success || !meals.success || !menu.success) return fail("Check the meal options and menu.")
  const saved = await database().$transaction(async (tx) => {
    const result = await tx.pG.updateMany({
      where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["PENDING", "SUSPENDED"] } },
      data: { food: food.data, meals: food.data === "No meals" ? [] : [...new Set(meals.data)], status: "DRAFT", verifiedAt: null },
    })
    if (!result.count) return false
    if (menu.data && food.data !== "No meals") await tx.foodMenu.upsert({ where: { pgId }, update: { text: menu.data }, create: { pgId, text: menu.data } })
    else await tx.foodMenu.deleteMany({ where: { pgId } })
    await tx.verificationRequest.deleteMany({ where: { pgId } })
    return true
  })
  if (!saved) return fail("This listing cannot be edited.")
  revalidatePath("/", "layout")
  return ok("Food information saved as a draft.")
}

export async function saveRoom(pgId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const result = roomFields.safeParse(Object.fromEntries(form))
  if (!result.success) return fail("Enter valid availability and pricing in whole rupees. Leave unknown charges blank.")
  const allowed = await database().pG.findFirst({ where: { id: pgId, ownerId: user.id, status: { notIn: ["PENDING", "SUSPENDED"] }, demo: false }, select: { id: true } })
  if (!allowed) return fail("This listing cannot be updated.")
  const { sharing, available, availabilityVersion, ...pricing } = result.data
  try {
    const changed = await database().$transaction(async (tx) => {
      const lock = await tx.pG.updateMany({ where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["PENDING", "SUSPENDED"] } }, data: { updatedAt: new Date() } })
      if (!lock.count) return false
      const room = await tx.roomType.findUnique({ where: { pgId_sharing: { pgId, sharing } }, include: { availability: true } })
      if (room?.availability && room.availability.updatedAt.toISOString() !== availabilityVersion) throw new Error("availability-changed")
      const roomId = room?.id ?? (await tx.roomType.create({ data: { pgId, sharing } })).id
      if (room?.availability) {
        const changed = await tx.roomAvailability.updateMany({
          where: { roomId, updatedAt: room.availability.updatedAt }, data: { available },
        })
        if (changed.count === 0) throw new Error("availability-changed")
      } else await tx.roomAvailability.create({ data: { roomId, available } })
      await tx.pricing.upsert({ where: { roomId }, update: pricing, create: { roomId, ...pricing } })
      return true
    })
    if (!changed) return fail("This listing cannot be updated.")
  } catch (error) {
    if ((error instanceof Error && error.message === "availability-changed") || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
      return fail("Availability changed while you edited it. Reload this page and try again.")
    }
    throw error
  }
  revalidatePath("/", "layout")
  return ok("Room pricing and availability updated.")
}

export async function changeRoomStatus(pgId: string, roomId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const action = z.enum(["restore", "retire"]).safeParse(form.get("roomAction"))
  if (!action.success || !id.safeParse(roomId).success) return fail("Choose a room type and action.")
  const restore = action.data === "restore"
  const result = await database().$transaction(async (tx) => {
    const lock = await tx.pG.updateMany({
      where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["PENDING", "SUSPENDED"] }, rooms: { some: { id: roomId, active: !restore } } },
      data: { updatedAt: new Date() },
    })
    if (!lock.count) return "unavailable"
    if (!restore && await tx.bookingRequest.count({ where: { roomId, status: { in: ["PENDING", "ACCEPTED"] } } })) return "requests"
    await tx.roomType.update({ where: { id: roomId }, data: { active: restore } })
    return "changed"
  })
  if (result === "requests") return fail("Finish or cancel active requests for this room type before retiring it.")
  if (result === "unavailable") return fail("This room type cannot be updated.")
  revalidatePath("/", "layout")
  return ok(restore ? "Room type restored." : "Room type retired. Its request history is still available.")
}

export async function uploadPhoto(pgId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const photo = form.get("photo")
  const type = z.enum(PhotoType).safeParse(form.get("type"))
  const label = text(3, 100).safeParse(form.get("label"))
  if (!(photo instanceof File) || photo.size < 16 || photo.size > 4_000_000 || !type.success || !label.success) {
    return fail("Choose a JPEG, PNG or WebP image up to 4 MB with a short caption.")
  }
  if (!await allowAttempts(`photo:${user.id}`, 20, 60 * 60_000)) return fail("Photo upload limit reached. Try again in one hour.")
  const ownerProperty = await database().pG.findFirst({ where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["SUSPENDED", "PENDING"] } }, select: { id: true } })
  if (!ownerProperty) return fail("This listing cannot be updated.")
  const content = await normalizePhoto(photo)
  if (!content) return fail("This image could not be read. Use a single JPEG, PNG or WebP image.")
  const added = await database().$transaction(async (tx) => {
    const updated = await tx.pG.updateMany({ where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["SUSPENDED", "PENDING"] } }, data: { status: "DRAFT", verifiedAt: null } })
    if (!updated.count) return false
    if (await tx.pGImage.count({ where: { pgId } }) >= 10) throw new Error("photo-limit")
    await tx.pGImage.create({ data: { pgId, label: label.data, type: type.data, content } })
    await tx.verificationRequest.deleteMany({ where: { pgId } })
    return true
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "photo-limit") return false
    throw error
  })
  if (!added) return fail("The listing cannot accept additional photographs. Each PG supports up to ten images.")
  revalidatePath("/", "layout")
  return ok("Photo added to your draft.")
}

async function updatePhoto(pgId: string, imageId: string, remove: boolean) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  if (!id.safeParse(pgId).success || !id.safeParse(imageId).success) return fail("Choose a photograph.")
  const updated = await database().$transaction(async (tx) => {
    const changed = await tx.pG.updateMany({
      where: { id: pgId, ownerId: user.id, demo: false, status: { notIn: ["SUSPENDED", "PENDING"] }, images: { some: { id: imageId } } },
      data: remove ? { status: "DRAFT", verifiedAt: null } : { updatedAt: new Date() },
    })
    if (!changed.count) return false
    if (remove) {
      await tx.pGImage.delete({ where: { id: imageId } })
      await tx.verificationRequest.deleteMany({ where: { pgId } })
    } else {
      await tx.pGImage.updateMany({ where: { pgId, cover: true }, data: { cover: false } })
      await tx.pGImage.update({ where: { id: imageId }, data: { cover: true } })
    }
    return true
  })
  if (!updated) return fail("This photograph cannot be changed.")
  revalidatePath("/", "layout")
  return ok(remove ? "Photograph removed. The listing is now a draft." : "Cover photograph updated.")
}

export async function setPhotoCover(pgId: string, imageId: string) {
  return updatePhoto(pgId, imageId, false)
}

export async function removePropertyPhoto(pgId: string, imageId: string, _: unknown, form: FormData) {
  if (form.get("confirmed") !== "on") return fail("Confirm that you want to remove this photograph.")
  return updatePhoto(pgId, imageId, true)
}

export async function submitProperty(pgId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const action = z.enum(["review", "publish"]).safeParse(form.get("action"))
  if (!action.success) return fail("Choose a valid listing action.")
  const submitting = action.data === "review"
  const updated = await database().pG.updateMany({
    where: {
      id: pgId, ownerId: user.id, demo: false,
      status: submitting ? { in: ["DRAFT", "REJECTED"] } : "APPROVED",
      rooms: { some: { active: true, pricing: { isNot: null } } },
      images: { some: {} },
    },
    data: { status: submitting ? "PENDING" : "PUBLISHED" },
  })
  if (!updated.count) return fail("Add at least one photo and room price before submitting a draft. Publication requires approval.")
  revalidatePath("/", "layout")
  return ok(submitting ? "Listing sent for review." : "Your listing is published.")
}

export async function requestVerification(pgId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const notes = text(20, 800).safeParse(form.get("notes"))
  if (!notes.success) return fail("Provide 20–800 characters explaining what the administrator can verify.")
  const saved = await database().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PG" WHERE id = ${pgId} FOR UPDATE`
    const record = await tx.pG.findFirst({
      where: { id: pgId, ownerId: user.id, status: "PUBLISHED", verifiedAt: null, demo: false },
      select: { verification: { select: { status: true } } },
    })
    if (!record || record.verification?.status === "PENDING") return false
    await tx.verificationRequest.upsert({
      where: { pgId }, update: { notes: notes.data, status: "PENDING", decisionNotes: null, checkedAt: null, checkedById: null },
      create: { pgId, notes: notes.data },
    })
    return true
  })
  if (!saved) return fail("Verification requests need a published listing that is available for review.")
  revalidatePath("/owner")
  return ok("Verification request sent.")
}

export async function respondToReview(reviewId: string, _: unknown, form: FormData) {
  const user = await getOwner()
  if (!user) return fail("Your owner application requires approval.")
  const response = text(10, 800).safeParse(form.get("reply"))
  if (!response.success) return fail("Enter a response between 10 and 800 characters.")
  const updated = await database().review.updateMany({ where: { id: reviewId, status: "APPROVED", pg: { ownerId: user.id } }, data: { pendingOwnerReply: response.data } })
  if (!updated.count) return fail("This review is unavailable.")
  revalidatePath("/", "layout")
  return ok("Your response was sent for moderation.")
}
