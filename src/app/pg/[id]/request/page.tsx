import Link from "next/link"
import { notFound } from "next/navigation"
import { createRequest, reportContent, writeReview } from "@/app/request-actions"
import { ActionForm } from "@/components/action-form"
import { PageTitle } from "@/components/ui"
import { formatPrice, optionalRatings, reviewCategories, roomCosts, type RatingKey } from "@/data/catalog"
import { getProperty } from "@/lib/catalog"
import { database } from "@/lib/db"
import { todayInIndia } from "@/lib/requests"
import { requireSession } from "@/lib/session"

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ review?: string }> }) {
  const [{ id }, { review }] = await Promise.all([params, searchParams])
  const requestPath = `/pg/${id}/request`
  const { user } = await requireSession(undefined, typeof review === "string" ? `${requestPath}?${new URLSearchParams({ review })}` : requestPath)
  const pg = await getProperty(id)
  if (!pg || pg.demo) notFound()
  const reviewToReport = typeof review === "string" && review.length <= 90
    ? await database().review.findFirst({ where: { id: review, pgId: id, status: "APPROVED" }, select: { id: true } })
    : undefined
  const userCanRequest = user.role === "STUDENT"
  const [eligibility, priceRows] = userCanRequest ? await Promise.all([
    database().bookingRequest.count({ where: { pgId: id, userId: user.id, status: "COMPLETED" } }),
    database().pricing.findMany({ where: { room: { pgId: id } }, select: { roomId: true, updatedAt: true } }),
  ]) : [0, []]
  const today = todayInIndia()
  const available = pg.rooms.filter((room) => room.beds > 0)
  const needsGuardian = user.profile?.under18
  const guardian = needsGuardian ? <label className="check-field"><input type="checkbox" name="guardian" required /> My parent or guardian reviewed this request and will be involved before I arrange accommodation.</label> : null

  return <div className="shell page narrow">
    <Link className="text-button" href={`/pg/${pg.id}`}>Back to property details</Link>
    <PageTitle title={pg.name}>Visits and booking requests</PageTitle>
    {reviewToReport && <section className="surface content-panel"><h2>Report review</h2>
      <ActionForm action={reportContent.bind(null, "review", reviewToReport.id)} submit="Send report">
        <label>Reason<textarea name="reason" minLength={10} maxLength={600} required /></label>
      </ActionForm>
    </section>}
    {userCanRequest && <>
      <section className="surface content-panel"><h2>Request a visit</h2>
        <ActionForm action={createRequest.bind(null, id, "visit")} submit="Send visit request">
          <label>Preferred visit date<input name="date" type="date" min={today} required /></label>
          <label>Preferred visit time (IST)<input name="time" type="time" required /></label>{guardian}
        </ActionForm>
      </section>
      <section className="surface content-panel"><h2>Send a booking request</h2>
        <p>Confirm the room, charges and house rules with the owner before making a commitment.</p>
        {available.length ? <ActionForm action={createRequest.bind(null, id, "booking")} submit="Send booking request">
          <label>Room type<select name="room" required>{available.map((room) => <option key={room.id} value={room.id}>{room.sharing} sharing · {formatPrice(room.rent)} rent per month</option>)}</select></label>
          <label>Preferred move-in date<input type="date" min={today} name="date" required /></label>
          {available.map((room) => {
            const costs = roomCosts(room)
            return <p className="secondary-text" key={room.id}>{room.sharing} sharing · Monthly {costs.monthly === null ? `at least ${formatPrice(costs.knownMonthly)}` : formatPrice(costs.monthly)} · Deposit {room.deposit === null ? "pending" : formatPrice(room.deposit)} · Move-in {costs.initial === null ? "total pending" : formatPrice(costs.initial)}</p>
          })}
          <details className="faq"><summary>House rules</summary><p className="preserve-space">{pg.rules}</p></details>
          <input type="hidden" name="rulesVersion" value={pg.rules} />
          {priceRows.map((row) => <input type="hidden" key={row.roomId} name={`priceVersion-${row.roomId}`} value={row.updatedAt.toISOString()} />)}
          <label className="check-field"><input type="checkbox" name="acknowledge" required /> I’ve reviewed the costs and house rules.</label>
          {guardian}
        </ActionForm> : <p>No rooms are currently available.</p>}
      </section>
      <section className="surface content-panel" id="write-review"><h2>Write a review</h2>
        {eligibility ? <ActionForm action={writeReview.bind(null, id)} submit="Submit review">
          <div className="review-fields">{Object.entries(reviewCategories).map(([key, label]) => <label key={key}>{label}<select name={key} defaultValue="" required={!optionalRatings.has(key as RatingKey)}>
            <option value="">{optionalRatings.has(key as RatingKey) ? "Not applicable" : "Select 1–5"}</option>{[1, 2, 3, 4, 5].map((value) => <option key={value}>{value}</option>)}
          </select></label>)}</div>
          <label>Feedback<textarea name="text" minLength={20} maxLength={1600} required /></label>
          <label>Optional photo (up to 4 MB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /><small>Choose a photo without faces, documents or personal information.</small></label>
        </ActionForm> : <p>A completed booking at this PG is required to submit a review.</p>}
      </section>
    </>}
    <section className="surface content-panel" id="report"><h2>Report incorrect information</h2>
      <ActionForm action={reportContent.bind(null, "listing", id)} submit="Send report">
        <label>What needs correcting?<textarea name="reason" minLength={10} maxLength={600} required /></label>
      </ActionForm>
    </section>
  </div>
}
