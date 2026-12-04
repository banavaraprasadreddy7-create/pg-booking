"use server"

import { Prisma, RequestStatus } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { optionalRatings, reviewCategories, type RatingKey } from "@/data/catalog"
import { published } from "@/lib/catalog"
import { database } from "@/lib/db"
import { allowAttempts } from "@/lib/rate-limit"
import { allowedTransitions, todayInIndia } from "@/lib/requests"
import { requireSession } from "@/lib/session"
import { normalizePhoto } from "@/lib/uploads"

const id = z.string().min(1).max(90)
const date = z.iso.date()
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const feedback = z.string().trim().min(20).max(1600)
const reason = z.string().trim().min(10).max(600)
const ok = (message: string) => ({ message, ok: true })
const fail = (message: string) => ({ message, ok: false })

export async function createRequest(pgId: string, kind: "visit" | "booking", _: unknown, form: FormData) {
  const { user } = await requireSession("STUDENT")
  if (!id.safeParse(pgId).success || !["visit", "booking"].includes(kind)) return fail("Choose a PG first.")
  if (user.profile?.under18 && form.get("guardian") !== "on") return fail("Ask a parent or guardian to review the request and join you before submitting.")
  const selectedDate = date.safeParse(form.get("date"))
  if (!selectedDate.success || selectedDate.data < todayInIndia()) return fail("Choose today or a future date.")
  if (!await allowAttempts(`request:${user.id}`, 25, 60 * 60_000)) return fail("Too many requests. Try again in one hour.")
  try {
    await database().$transaction(async (db) => {
      await db.$queryRaw`SELECT id FROM "PG" WHERE id = ${pgId} FOR SHARE`
      const property = await db.pG.findFirst({ where: { ...published, id: pgId, demo: false }, select: { rules: true, ownerId: true, name: true } })
      if (!property) throw new InputError("This PG is currently unavailable.")
      const guardianInvolved = user.profile?.under18 === true
      let requestId: string
      if (kind === "visit") {
        const selectedTime = time.safeParse(form.get("time"))
        if (!selectedTime.success) throw new InputError("Choose a visit time.")
        const preferredAt = new Date(`${selectedDate.data}T${selectedTime.data}:00+05:30`)
        if (preferredAt <= new Date()) throw new InputError("Choose a future visit time.")
        const request = await db.visitRequest.create({ data: { pgId, userId: user.id, preferredAt, guardianInvolved }, select: { id: true } })
        requestId = request.id
      } else {
        if (form.get("acknowledge") !== "on") throw new InputError("Review the pricing and house rules before submitting.")
        const roomId = id.safeParse(form.get("room"))
        if (!roomId.success) throw new InputError("Choose a room type.")
        const room = await db.roomType.findFirst({ where: { id: roomId.data, pgId, active: true }, include: { pricing: true, availability: true } })
        if (!room?.pricing || !room.availability?.available) throw new InputError("This room type is currently full.")
        if (room.pricing.updatedAt.toISOString() !== form.get(`priceVersion-${room.id}`) || property.rules !== form.get("rulesVersion")) {
          throw new InputError("The pricing or house rules changed. Refresh this page and review the new details.")
        }
        if (user.profile?.under18) await db.userProfile.update({ where: { userId: user.id }, data: { guardianInvolved: true } })
        const { rent, deposit, foodCharge, electricity, internet, laundry, other, moveInFee } = room.pricing
        const request = await db.bookingRequest.create({ data: {
          pgId, userId: user.id, roomId: room.id, moveIn: new Date(selectedDate.data), acceptedRules: property.rules,
          quote: { rent, deposit, foodCharge, electricity, internet, laundry, other, moveInFee },
          guardianInvolved,
        }, select: { id: true } })
        requestId = request.id
      }
      await db.notification.create({ data: {
        userId: property.ownerId, message: `New ${kind} request for ${property.name}.`,
        href: `/owner/${kind === "booking" ? "bookings" : "visits"}?request=${requestId}#request-${requestId}`,
      } })
    })
  } catch (error) {
    if (error instanceof InputError) return fail(error.message)
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail(`You already have an active ${kind} request for this PG.`)
    throw error
  }
  revalidatePath("/bookings")
  revalidatePath("/visits")
  return ok(`Your ${kind} request was sent. Check your profile for updates.`)
}

class InputError extends Error {}

export async function updateRequest(kind: "visit" | "booking", requestId: string, _: unknown, form: FormData) {
  const { user } = await requireSession()
  const statusInput = z.enum(RequestStatus).safeParse(form.get("status"))
  if (!statusInput.success || !id.safeParse(requestId).success || !["visit", "booking"].includes(kind)) return fail("Choose a valid request status.")
  const next = statusInput.data
  if (user.role !== "OWNER" && user.role !== "STUDENT") return fail("This account cannot manage requests.")
  const actor = user.role === "OWNER" ? "owner" : "student"
  try {
    await database().$transaction(async (db) => {
      const include = { pg: { select: { ownerId: true, name: true, status: true } }, user: { select: { profile: true } } } as const
      const booking = kind === "booking" ? await db.bookingRequest.findUnique({ where: { id: requestId }, include }) : null
      const visit = kind === "visit" ? await db.visitRequest.findUnique({ where: { id: requestId }, include }) : null
      const request = booking ?? visit
      if (!request || (actor === "owner" ? request.pg.ownerId !== user.id || user.owner?.status !== "APPROVED" : request.userId !== user.id)) {
        throw new InputError("This request is unavailable.")
      }
      if (!allowedTransitions(actor, request.status).includes(next)) throw new InputError("This request can no longer move to the selected status.")
      if (next === "ACCEPTED" && request.pg.status !== "PUBLISHED") throw new InputError("Publish the property before accepting new requests.")
      if (next === "COMPLETED" && (booking ? booking.moveIn.toISOString().slice(0, 10) > todayInIndia() : (visit?.preferredAt ?? new Date()) > new Date())) {
        throw new InputError("The request can be completed after the scheduled date or visit time.")
      }
      if (booking?.user.profile?.under18 && next === "ACCEPTED" && (!booking.guardianInvolved || form.get("ownerGuardianConfirmed") !== "on")) {
        throw new InputError("Confirm involvement of the student’s parent or guardian before accepting.")
      }
      const where = { id: requestId, status: request.status }
      const data = { status: next }
      const guardianConfirmedAt = booking?.user.profile?.under18 && next === "ACCEPTED" ? new Date() : undefined
      const changed = booking ? await db.bookingRequest.updateMany({ where, data: { ...data, guardianConfirmedAt } }) : await db.visitRequest.updateMany({ where, data })
      if (!changed.count) throw new InputError("The status changed. Refresh the page and try again.")
      if (booking && next === "ACCEPTED") {
        const reserved = await db.roomAvailability.updateMany({
          where: { roomId: booking.roomId, available: { gt: 0 } }, data: { available: { decrement: 1 } },
        })
        if (!reserved.count) throw new InputError("There are no available beds of this room type.")
      }
      if (booking && next === "CANCELLED" && request.status === "ACCEPTED") {
        await db.roomAvailability.update({ where: { roomId: booking.roomId }, data: { available: { increment: 1 } } })
      }
      await db.notification.create({ data: {
        userId: actor === "owner" ? request.userId : request.pg.ownerId,
        message: `${request.pg.name}: ${kind} request ${next.toLowerCase()}.`,
        href: `${actor === "owner" ? "" : "/owner"}/${kind === "booking" ? "bookings" : "visits"}?request=${requestId}#request-${requestId}`,
      } })
    })
  } catch (error) {
    if (error instanceof InputError) return fail(error.message)
    throw error
  }
  revalidatePath("/", "layout")
  return ok("Request status updated.")
}

export async function writeReview(pgId: string, _: unknown, form: FormData) {
  const { user } = await requireSession("STUDENT")
  const text = feedback.safeParse(form.get("text"))
  const ratings = z.partialRecord(z.enum(Object.keys(reviewCategories) as [keyof typeof reviewCategories, ...Array<keyof typeof reviewCategories>]), z.coerce.number().int().min(1).max(5)).safeParse(
    Object.fromEntries(Object.keys(reviewCategories).map((key) => [key, form.get(key)]).filter(([key, value]) => !optionalRatings.has(key as RatingKey) || !!value)),
  )
  if (!id.safeParse(pgId).success || !text.success || !ratings.success ||
    Object.keys(reviewCategories).some((key) => !optionalRatings.has(key as RatingKey) && ratings.data[key as RatingKey] === undefined)) {
    return fail("Complete the ratings and write 20–1,600 characters of feedback.")
  }
  if (!await allowAttempts(`review:${user.id}`, 8, 60 * 60_000)) return fail("Too many reviews. Try again in one hour.")
  const resident = await database().bookingRequest.findFirst({ where: { pgId, userId: user.id, status: "COMPLETED", pg: { ...published, demo: false } }, select: { id: true } })
  if (!resident) return fail("A completed booking at this PG is required to review it.")
  const photo = form.get("photo")
  const requestedPhoto = photo instanceof File && photo.size > 0
  const content = requestedPhoto ? await normalizePhoto(photo) : null
  if (requestedPhoto && !content) return fail("Choose a single JPEG, PNG or WebP image up to 4 MB.")
  try {
    await database().review.create({ data: { pgId, userId: user.id, ratings: ratings.data, text: text.data, photo: content ? { create: { content } } : undefined } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail("You already submitted a review for this PG.")
    throw error
  }
  revalidatePath("/my-reviews")
  return ok("Your review was submitted for moderation.")
}

export async function reportContent(kind: "review" | "listing", targetId: string, _: unknown, form: FormData) {
  const { user } = await requireSession()
  const text = reason.safeParse(form.get("reason"))
  if (!id.safeParse(targetId).success || !text.success || !["review", "listing"].includes(kind)) return fail("Enter a reason between 10 and 600 characters.")
  if (!await allowAttempts(`report:${user.id}`, 15, 60 * 60_000)) return fail("Too many reports. Try again in one hour.")
  const db = database()
  try {
    if (kind === "review") {
      const review = await db.review.findFirst({ where: { id: targetId, status: "APPROVED", pg: { ...published, demo: false } }, select: { id: true } })
      if (!review) return fail("This review is unavailable.")
      await db.reviewReport.create({ data: { userId: user.id, reviewId: targetId, reason: text.data } })
    } else {
      const property = await db.pG.findFirst({ where: { ...published, id: targetId, demo: false }, select: { id: true } })
      if (!property) return fail("This listing is unavailable.")
      await db.listingReport.create({ data: { userId: user.id, pgId: targetId, reason: text.data } })
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail("You already reported this content.")
    throw error
  }
  return ok("Your report was sent for review.")
}
