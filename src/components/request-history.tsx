import { RequestStatus } from "@prisma/client"
import Link from "next/link"
import { RequestList, requestStatusLabels } from "./request-list"
import { PageNavigation } from "./page-navigation"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"

export type HistoryQuery = { page?: string; status?: string; request?: string }
const pageSize = 15
const requestFields = { pg: { select: { id: true, name: true } }, user: { select: { name: true, profile: { select: { under18: true } } } } } as const

export async function RequestHistory({ kind, query, actor, userId, path }: {
  kind: "booking" | "visit"; query: HistoryQuery; actor: "student" | "owner" | "admin"; userId?: string; path: string
}) {
  if (actor !== "admin" && !userId) throw new Error("A request history requires an account.")
  const status = Object.values(RequestStatus).find((value) => value === query.status)
  const request = typeof query.request === "string" && /^[a-zA-Z0-9_-]{1,90}$/.test(query.request) ? query.request : undefined
  const where = { id: request, status, userId: actor === "student" ? userId : undefined, pg: actor === "owner" ? { ownerId: userId, demo: false } : undefined }
  const db = database()
  const total = kind === "booking" ? await db.bookingRequest.count({ where }) : await db.visitRequest.count({ where })
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(pageNumber(query.page), pages)
  const window = { take: pageSize, skip: (page - 1) * pageSize, orderBy: [{ createdAt: "desc" as const }, { id: "asc" as const }] }
  const rows = kind === "booking"
    ? await db.bookingRequest.findMany({ where, include: { ...requestFields, room: { select: { sharing: true } } }, ...window })
    : await db.visitRequest.findMany({ where, include: requestFields, ...window })
  const requests = rows.map((row) => ({ ...row, user: actor === "owner" ? row.user : undefined }))

  return <>
    {request ? <Link className="button secondary compact" href={path}>View all requests</Link> : <form method="get" action={path} className="history-filter">
      <label className="sort-field">Status <select name="status" defaultValue={status ?? ""}>
        <option value="">All statuses</option>
        {Object.entries(requestStatusLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
      <button className="button secondary compact">Apply status</button>
    </form>}
    <RequestList requests={requests} kind={kind} actor={actor} />
    <PageNavigation page={page} pages={pages} label="Request pages" href={(next) => `${path}?page=${next}${status ? `&status=${status}` : ""}`} />
  </>
}
