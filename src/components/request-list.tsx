import type { RequestStatus } from "@prisma/client"
import Link from "next/link"
import { z } from "zod"
import { ActionForm } from "./action-form"
import { EmptyState } from "./ui"
import { updateRequest } from "@/app/request-actions"
import { allowedTransitions } from "@/lib/requests"
import { formatDate, formatPrice, roomCosts } from "@/data/catalog"

export type RequestRow = {
  id: string
  status: RequestStatus
  pg: { id: string; name: string }
  user?: { name: string; profile: { under18: boolean } | null }
  preferredAt?: Date
  moveIn?: Date
  room?: { sharing: string }
  createdAt?: Date
  quote?: unknown
  acceptedRules?: string
  guardianInvolved?: boolean
  guardianConfirmedAt?: Date | null
}
export const requestStatusLabels: Record<RequestStatus, string> = { PENDING: "Pending", ACCEPTED: "Accepted", REJECTED: "Rejected", CANCELLED: "Cancelled", COMPLETED: "Completed" }
const scheduled = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })
const onlyDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })
const money = z.number().int().nonnegative()
const charge = money.nullable().default(null)
const snapshot = z.object({
  rent: money, deposit: charge, foodCharge: charge, electricity: charge, internet: charge, laundry: charge, other: charge, moveInFee: charge,
})
const quoteLabels = [
  ["rent", "Monthly rent"], ["foodCharge", "Food"], ["electricity", "Electricity"], ["internet", "Wi-Fi"],
  ["laundry", "Laundry"], ["other", "Other monthly charges"], ["deposit", "Refundable deposit"], ["moveInFee", "Non-refundable move-in fee"],
] as const

function BookingQuote({ request }: { request: RequestRow }) {
  const pricing = snapshot.safeParse(request.quote)
  if (!pricing.success) return null
  const total = roomCosts({ ...pricing.data, id: request.id, sharing: request.room?.sharing ?? "", beds: 0 })
  return <details className="faq request-quote"><summary>Price and house rules at the time of request</summary>
    <dl className="cost-list">{quoteLabels.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{pricing.data[key] === null ? "Pending" : formatPrice(pricing.data[key])}</dd></div>)}
      <div className="cost-total"><dt>Total monthly cost</dt><dd>{total.monthly === null ? `At least ${formatPrice(total.knownMonthly)}` : formatPrice(total.monthly)}</dd></div>
      <div className="cost-total"><dt>Initial move-in cost</dt><dd>{total.initial === null ? "Pending" : formatPrice(total.initial)}</dd></div>
    </dl>
    {request.acceptedRules && <p className="preserve-space">{request.acceptedRules}</p>}
  </details>
}

export function RequestList({ requests, kind, actor }: { requests: RequestRow[]; kind: "visit" | "booking"; actor: "student" | "owner" | "admin" }) {
  if (!requests.length) return <EmptyState title={`No ${kind} requests yet`}>{actor === "student" && <Link className="button secondary" href="/search">Browse PGs</Link>}</EmptyState>
  return <div className="detail-stack">{requests.map((request) => {
    const transitions = actor === "admin" ? [] : allowedTransitions(actor, request.status)
    return <article key={request.id} className="surface content-panel" id={`request-${request.id}`}>
      <div className="pg-card-title"><h2>{request.pg.name}</h2><span className="badge">{requestStatusLabels[request.status]}</span></div>
      {request.user && <p>Requested by {request.user.name}</p>}
      {request.createdAt && <p className="secondary-text">Requested {formatDate(request.createdAt.toISOString())}</p>}
      {request.preferredAt && <p>Visit {scheduled.format(request.preferredAt)} IST</p>}
      {request.moveIn && <p>{request.room?.sharing} sharing · Move-in {onlyDate.format(request.moveIn)}</p>}
      {request.guardianConfirmedAt ? <p>Parent or guardian involvement confirmed {formatDate(request.guardianConfirmedAt.toISOString())}.</p>
        : request.guardianInvolved && <p>The student indicated parent or guardian involvement.</p>}
      {kind === "booking" && <BookingQuote request={request} />}
      {transitions.length > 0 && <ActionForm action={updateRequest.bind(null, kind, request.id)} submit="Update request" secondary>
        <label>New status<select name="status">{transitions.map((status) => <option key={status} value={status}>{requestStatusLabels[status]}</option>)}</select></label>
        {kind === "booking" && actor === "owner" && request.user?.profile?.under18 && transitions.includes("ACCEPTED") &&
          <label className="check-field"><input type="checkbox" name="ownerGuardianConfirmed" /> I confirmed parent or guardian involvement.</label>}
      </ActionForm>}
    </article>
  })}</div>
}
