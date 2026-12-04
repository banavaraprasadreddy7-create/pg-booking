"use server"

import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { database } from "@/lib/db"
import { requireSession } from "@/lib/session"
import { published } from "@/lib/catalog"

const fail = (message: string) => ({ message, ok: false })
const done = (message: string) => ({ message, ok: true })
const value = (min: number, max: number) => z.string().trim().min(min).max(max)
const idSchema = value(1, 90)
const commands = z.enum(["owner", "account", "listing", "verification", "review", "owner-reply", "listing-report", "review-report", "disable-offer"])

type AdminCommand = z.infer<typeof commands>

async function moderate(db: Prisma.TransactionClient, actorId: string, kind: AdminCommand, id: string, action: string, form: FormData) {
  if (kind === "owner" && (action === "APPROVED" || action === "REJECTED")) {
    const updated = await db.ownerProfile.updateMany({ where: { userId: id, status: "PENDING", user: { suspended: false } }, data: { status: action } })
    if (updated.count) await db.notification.create({ data: { userId: id, message: `Your PG owner application was ${action.toLowerCase()}.`, href: "/owner" } })
    return updated.count
  }
  if (kind === "account" && (action === "SUSPEND" || action === "RESTORE")) {
    const updated = await db.user.updateMany({ where: { id, role: { not: "ADMIN" }, suspended: action !== "SUSPEND" }, data: { suspended: action === "SUSPEND" } })
    if (updated.count && action === "SUSPEND") await db.session.deleteMany({ where: { userId: id } })
    return updated.count
  }
  if (kind === "listing" && (action === "APPROVED" || action === "REJECTED" || action === "SUSPENDED" || action === "REINSTATE")) {
    const updated = await db.pG.updateMany({
      where: { id, demo: false, status: action === "REINSTATE" ? "SUSPENDED" : action === "SUSPENDED" ? "PUBLISHED" : "PENDING", owner: { status: "APPROVED", user: { suspended: false } } },
      data: { status: action === "REINSTATE" ? "DRAFT" : action, verifiedAt: null },
    })
    if (updated.count && action === "SUSPENDED") {
      await db.verificationRequest.updateMany({ where: { pgId: id }, data: { status: "REJECTED" } })
    }
    if (updated.count) {
      const listing = await db.pG.findUniqueOrThrow({ where: { id }, select: { name: true, ownerId: true } })
      await db.notification.create({ data: {
        userId: listing.ownerId, message: `${listing.name}: listing ${action === "REINSTATE" ? "returned to draft" : action.toLowerCase()}.`, href: "/owner/properties",
      } })
    }
    return updated.count
  }
  if (kind === "verification" && (action === "APPROVED" || action === "REJECTED")) {
    const notes = value(20, 800).safeParse(form.get("decisionNotes"))
    if (action === "APPROVED" && (form.get("checked") !== "on" || !notes.success)) return 0
    const listing = await db.pG.updateMany({
      where: { id, status: "PUBLISHED", demo: false, owner: { user: { suspended: false } }, verification: { status: "PENDING" } },
      data: { verifiedAt: action === "APPROVED" ? new Date() : null },
    })
    if (listing.count) {
      const property = await db.pG.findUniqueOrThrow({ where: { id }, select: { name: true, ownerId: true } })
      await db.verificationRequest.updateMany({
        where: { pgId: id, status: "PENDING" },
        data: { status: action, decisionNotes: notes.data ?? null, checkedAt: new Date(), checkedById: actorId },
      })
      await db.notification.create({ data: { userId: property.ownerId, message: `${property.name}: verification request ${action.toLowerCase()}.`, href: "/owner/properties" } })
    }
    return listing.count
  }
  if (kind === "review" && (action === "APPROVED" || action === "REJECTED")) {
    const review = await db.review.findFirst({ where: { id, status: { not: action } }, select: { id: true, pgId: true, userId: true } })
    if (!review) return 0
    const verifiedResident = action === "APPROVED" && form.get("checked") === "on" && !!await db.bookingRequest.findFirst({
      where: { pgId: review.pgId, userId: review.userId, status: "COMPLETED" }, select: { id: true },
    })
    const updated = await db.review.updateMany({ where: { id, status: { not: action } }, data: { status: action, verifiedResident } })
    if (updated.count) await db.notification.create({ data: { userId: review.userId, message: `Your review was ${action.toLowerCase()}.`, href: "/my-reviews" } })
    return updated.count
  }
  if (kind === "owner-reply" && ["APPROVED", "REJECTED", "REMOVE_REPLY"].includes(action)) {
    const review = await db.review.findFirst({
      where: { id, status: "APPROVED" },
      select: { pendingOwnerReply: true, ownerReply: true, pg: { select: { ownerId: true } } },
    })
    if (!review) return 0
    const remove = action === "REMOVE_REPLY"
    const reply = remove ? review.ownerReply : review.pendingOwnerReply
    if (!reply) return 0
    const updated = await db.review.updateMany({
      where: { id, status: "APPROVED", ...(remove ? { ownerReply: reply } : { pendingOwnerReply: reply }) },
      data: remove ? { ownerReply: null } : { pendingOwnerReply: null, ownerReply: action === "APPROVED" ? reply : undefined },
    })
    if (updated.count) await db.notification.create({ data: {
      userId: review.pg.ownerId, message: `Your reply to a review was ${remove ? "removed" : action.toLowerCase()}.`, href: "/owner/reviews",
    } })
    return updated.count
  }
  if (kind === "listing-report" && action === "RESOLVE") return (await db.listingReport.updateMany({ where: { id, resolved: false }, data: { resolved: true } })).count
  if (kind === "review-report" && action === "RESOLVE") return (await db.reviewReport.updateMany({ where: { id, resolved: false }, data: { resolved: true } })).count
  if (kind === "disable-offer" && action === "DISABLE") return (await db.offer.updateMany({ where: { id, active: true }, data: { active: false } })).count
  return 0
}

export async function adminDecision(kind: AdminCommand, targetId: string, _: unknown, form: FormData) {
  const { user } = await requireSession("ADMIN")
  const action = z.string().max(24).safeParse(form.get("action"))
  if (!commands.safeParse(kind).success || !idSchema.safeParse(targetId).success || !action.success) return fail("Choose a valid moderation action.")
  const changed = await database().$transaction(async (db) => {
    const count = await moderate(db, user.id, kind, targetId, action.data, form)
    if (count) await db.auditLog.create({ data: {
      actorId: user.id, action: `${kind}.${action.data}`, subject: targetId,
      details: kind === "verification" ? value(20, 800).safeParse(form.get("decisionNotes")).data : undefined,
    } })
    return count
  })
  if (!changed) return fail(kind === "verification" && action.data === "APPROVED"
    ? "Record what you checked and confirm the evidence before approving this request."
    : "The item has changed or the decision requires confirmation.")
  revalidatePath("/", "layout")
  return done("Decision saved.")
}

const location = z.object({ state: value(2, 100), district: value(2, 100), city: value(2, 100), college: value(0, 140) })
const locationType = z.enum(["district", "city", "college"])

export async function addLocation(_: unknown, form: FormData) {
  const { user } = await requireSession("ADMIN")
  const input = location.safeParse(Object.fromEntries(form))
  if (!input.success) return fail("Choose a state and enter a district and city.")
  const { state, district, city, college } = input.data
  const currentState = await database().state.findUnique({ where: { name: state } })
  if (!currentState) return fail("Choose a state or union territory from the catalogue.")
  await database().$transaction(async (db) => {
    const region = await db.district.upsert({ where: { stateId_name: { stateId: currentState.id, name: district } }, update: {}, create: { stateId: currentState.id, name: district } })
    const place = await db.city.upsert({ where: { districtId_name: { districtId: region.id, name: city } }, update: {}, create: { districtId: region.id, name: city } })
    if (college) await db.college.upsert({ where: { cityId_name: { cityId: place.id, name: college } }, update: {}, create: { cityId: place.id, name: college } })
    await db.auditLog.create({ data: { actorId: user.id, action: "location.upsert", subject: place.id } })
  })
  revalidatePath("/", "layout")
  return done("Location saved.")
}

export async function renameLocation(kind: z.infer<typeof locationType>, locationId: string, _: unknown, form: FormData) {
  const { user } = await requireSession("ADMIN")
  const next = value(2, kind === "college" ? 140 : 100).safeParse(form.get("name"))
  if (!locationType.safeParse(kind).success || !idSchema.safeParse(locationId).success || !next.success) return fail("Enter a valid location name.")
  try {
    const updated = await database().$transaction(async (db) => {
      const data = { name: next.data }
      const where = { id: locationId, name: { not: next.data } }
      const result = kind === "district" ? await db.district.updateMany({ where, data })
        : kind === "city" ? await db.city.updateMany({ where, data })
        : await db.college.updateMany({ where, data })
      if (result.count) await db.auditLog.create({ data: { actorId: user.id, action: `location.rename.${kind}`, subject: locationId } })
      return result.count
    })
    if (!updated) return fail("Choose an existing location and a different name.")
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail("This name already exists in the same area.")
    throw error
  }
  revalidatePath("/", "layout")
  return done("Location renamed.")
}

const offer = z.object({ pgId: z.string().max(90), title: value(5, 100), description: value(20, 800), starts: z.iso.date(), ends: z.iso.date() })

export async function saveOffer(offerId: string | null, _: unknown, form: FormData) {
  const { user } = await requireSession("ADMIN")
  const input = offer.safeParse(Object.fromEntries(form))
  if (!input.success || (offerId !== null && !idSchema.safeParse(offerId).success)) return fail("Enter an offer title, terms and valid dates.")
  const { pgId, title, description, starts, ends } = input.data
  const startsAt = new Date(`${starts}T00:00:00+05:30`)
  const endsAt = new Date(`${ends}T23:59:59+05:30`)
  const active = form.get("active") === "on"
  if (startsAt > endsAt || (active && endsAt < new Date())) return fail("Choose an end date after the start date. Enabled offers need a current or future end date.")
  if (active && pgId && !await database().pG.findFirst({ where: { ...published, demo: false, id: pgId }, select: { id: true } })) return fail("Choose a published property for an enabled offer.")
  if (pgId && !await database().pG.findFirst({ where: { demo: false, id: pgId }, select: { id: true } })) return fail("Choose an existing property.")
  const saved = await database().$transaction(async (db) => {
    const data = { pgId: pgId || null, title, description, startsAt, endsAt, active }
    if (offerId) {
      const updated = await db.offer.updateMany({ where: { id: offerId }, data })
      if (!updated.count) return false
      await db.auditLog.create({ data: { actorId: user.id, action: "offer.update", subject: offerId } })
    } else {
      const created = await db.offer.create({ data })
      await db.auditLog.create({ data: { actorId: user.id, action: "offer.create", subject: created.id } })
    }
    return true
  })
  if (!saved) return fail("This offer could not be found.")
  revalidatePath("/", "layout")
  return done("Offer saved.")
}
