import Link from "next/link"
import { Approval, Moderation, Role } from "@prisma/client"
import { notFound } from "next/navigation"
import { AdminFilters, Decision, findText, listFilter, OfferFields, Records, shortSearch } from "@/components/admin-controls"
import { AdminLocations } from "@/components/admin-locations"
import { PageNavigation } from "@/components/page-navigation"
import { RequestHistory, type HistoryQuery } from "@/components/request-history"
import { PageTitle } from "@/components/ui"
import { formatDate, formatPrice } from "@/data/catalog"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"
import { requireSession } from "@/lib/session"
import { adminSections } from "../sections"

type AdminQuery = HistoryQuery & { q?: string; record?: string; kind?: string; property?: string }
const pageSize = 15
const nameFilter = (text: string) => ({ name: findText(text) })
const accountFilter = (text: string) => ({ OR: [nameFilter(text), { email: findText(text) }] })
const validId = (value: unknown) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,90}$/.test(value) ? value : undefined

export default async function AdminPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<AdminQuery> }) {
  await requireSession("ADMIN")
  const [{ section = [] }, query] = await Promise.all([params, searchParams])
  const [area = ""] = section
  const title = adminSections.find(([value]) => value === area)?.[1]
  if (!title || section.length > 1) notFound()
  const path = area ? `/admin/${area}` : "/admin"
  const q = shortSearch(query.q)
  const recordId = validId(query.record)
  const db = database()
  let detail: React.ReactNode
  let navigation: React.ReactNode
  const pageFor = (total: number, status?: string, kind?: string) => {
    const pages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(pageNumber(query.page), pages)
    const links = <PageNavigation page={page} pages={pages} label={`${title} pages`} href={(next) => {
      const options = new URLSearchParams({ page: String(next) })
      if (q) options.set("q", q)
      if (status) options.set("status", status)
      if (kind) options.set("kind", kind)
      return `${path}?${options}`
    }} />
    return { links, window: { skip: (page - 1) * pageSize, take: pageSize } }
  }

  if (!area) {
    const [users, owners, listings, pending, published, bookings, visits, reports, reviews, replies] = await Promise.all([
      db.user.count(), db.ownerProfile.count(), db.pG.count({ where: { demo: false } }),
      db.pG.count({ where: { demo: false, status: "PENDING" } }), db.pG.count({ where: { demo: false, status: "PUBLISHED" } }),
      db.bookingRequest.count(), db.visitRequest.count(), db.listingReport.count({ where: { resolved: false } }),
      db.review.count({ where: { status: "PENDING" } }), db.review.count({ where: { status: "APPROVED", pendingOwnerReply: { not: null } } }),
    ])
    const metrics = [
      ["Users", users, "users"], ["Owners", owners, "owners"], ["PG listings", listings, "listings"],
      ["Pending approvals", pending, "listings?status=PENDING"], ["Published listings", published, "listings?status=PUBLISHED"],
      ["Booking requests", bookings, "bookings"], ["Visit requests", visits, "visits"], ["Reported listings", reports, "reports"],
      ["Pending reviews", reviews, "reviews?status=PENDING"], ["Pending owner replies", replies, "reviews?status=OWNER_REPLY"],
    ]
    detail = <div className="cards-grid">{metrics.map(([label, count, target]) => <Link className="surface info-card" href={`/admin/${target}`} key={label}><h3>{label}</h3><p className="dashboard-count">{count}</p></Link>)}</div>
  } else if (area === "users") {
    const choices = Object.values(Role)
    const role = listFilter(query.status, choices)
    const where = { role, ...(q ? accountFilter(q) : {}) }
    const pagination = pageFor(await db.user.count({ where }), role)
    navigation = pagination.links
    const users = await db.user.findMany({
      where, select: { id: true, email: true, name: true, role: true, suspended: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], ...pagination.window,
    })
    detail = <><AdminFilters path={path} query={q} status={role} choices={choices} />
      <Records empty="No matching users">{users.map((user) => <article key={user.id} className="surface content-panel">
        <h2>{user.name}</h2><p>{user.email} · {user.role.toLowerCase()}{user.suspended ? " · Suspended" : ""}</p>
        {user.role !== "ADMIN" && <Decision target={user.id} kind="account" choices={[user.suspended ? "RESTORE" : "SUSPEND"]} />}
      </article>)}</Records></>
  } else if (area === "owners") {
    const choices = Object.values(Moderation)
    const status = listFilter(query.status, choices)
    const where = { status, user: q ? accountFilter(q) : undefined }
    const pagination = pageFor(await db.ownerProfile.count({ where }), status)
    navigation = pagination.links
    const owners = await db.ownerProfile.findMany({
      where, include: { user: { select: { email: true, name: true } } },
      orderBy: [{ status: "asc" }, { userId: "asc" }], ...pagination.window,
    })
    detail = <><AdminFilters path={path} query={q} status={status} choices={choices} />
      <Records empty="No matching owner applications">{owners.map((record) => <article key={record.userId} className="surface content-panel">
        <h2>{record.user.name}</h2><p>{record.user.email} · {record.status.toLowerCase()}</p>
        {record.status === "PENDING" && <Decision target={record.userId} kind="owner" choices={["APPROVED", "REJECTED"]} />}
      </article>)}</Records></>
  } else if (area === "listings") {
    const choices = Object.values(Approval)
    const status = listFilter(query.status, choices)
    const where = { demo: false, status, id: recordId, OR: q ? [nameFilter(q), { city: nameFilter(q) }, { locality: findText(q) }] : undefined }
    const pagination = pageFor(await db.pG.count({ where }), status)
    navigation = pagination.links
    const records = await db.pG.findMany({
      where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], ...pagination.window,
      include: {
        city: { select: { name: true } }, rooms: { where: { active: true }, include: { pricing: true } }, amenities: { include: { amenity: true } }, menu: true,
        images: { select: { id: true, label: true } },
      },
    })
    detail = <><AdminFilters path={path} query={q} status={status} choices={choices} />
      <Records empty="No matching property listings">{records.map((record) => <article className="surface content-panel" key={record.id}>
        <div className="pg-card-title"><h2>{record.name}</h2><span className="badge">{record.status.toLowerCase()}</span></div>
        <p>{record.address} · {record.category} · {record.city.name}</p><p>{record.description}</p>
        <details className="faq"><summary>Property details</summary>
          <p className="preserve-space">{record.rules}</p><p>{record.food}{record.meals.length > 0 && ` · ${record.meals.join(", ")}`}</p>
          {record.nearby && <p className="preserve-space">{record.nearby}</p>}
          {record.menu && <p className="preserve-space">{record.menu.text}</p>}
          <p>{record.amenities.map((item) => item.amenity.name).join(", ")}</p>
          {record.rooms.map((room) => <p key={room.id}>{room.sharing} sharing · Rent {room.pricing ? formatPrice(room.pricing.rent) : "pending"} · Deposit {room.pricing?.deposit == null ? "pending" : formatPrice(room.pricing.deposit)}</p>)}
          <div className="footer-links">{record.images.map((image) => <a className="text-button" key={image.id} href={`/api/private-photo/${image.id}`} target="_blank" rel="noreferrer">{image.label}</a>)}</div>
        </details>
        {record.status === "PENDING" && <Decision target={record.id} kind="listing" choices={["APPROVED", "REJECTED"]} />}
        {record.status === "PUBLISHED" && <><Decision target={record.id} kind="listing" choices={["SUSPENDED"]} /><Link className="text-button" href={`/admin/offers?property=${record.id}`}>Create offer for this PG</Link></>}
        {record.status === "SUSPENDED" && <Decision target={record.id} kind="listing" choices={["REINSTATE"]} />}
      </article>)}</Records></>
  } else if (area === "verification") {
    const choices = Object.values(Moderation)
    const status = listFilter(query.status, choices)
    const where = { status, pg: { demo: false, ...(q ? nameFilter(q) : {}) } }
    const pagination = pageFor(await db.verificationRequest.count({ where }), status)
    navigation = pagination.links
    const list = await db.verificationRequest.findMany({
      where, include: { pg: { select: { name: true, address: true } }, checkedBy: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { pgId: "asc" }], ...pagination.window,
    })
    detail = <><AdminFilters path={path} query={q} status={status} choices={choices} />
      <Records empty="No matching verification requests">{list.map((record) => <article key={record.pgId} className="surface content-panel">
        <h2>{record.pg.name}</h2><p>{record.pg.address}</p><p>{record.notes}</p><p>{record.status.toLowerCase()}</p>
        {record.decisionNotes && <p className="preserve-space">{record.decisionNotes}</p>}
        {record.checkedAt && <p className="secondary-text">{formatDate(record.checkedAt.toISOString())}{record.checkedBy && ` · ${record.checkedBy.name}`}</p>}
        {record.status === "PENDING" && <Decision target={record.pgId} kind="verification" choices={["APPROVED", "REJECTED"]} confirm="I independently checked the property information and evidence." />}
      </article>)}</Records></>
  } else if (area === "colleges" || area === "locations") {
    detail = <AdminLocations area={area} params={query} />
  } else if (area === "bookings" || area === "visits") {
    detail = <RequestHistory kind={area === "bookings" ? "booking" : "visit"} query={query} actor="admin" path={path} />
  } else if (area === "reviews") {
    const choices = [...Object.values(Moderation), "OWNER_REPLY"]
    const filter = listFilter(query.status, choices)
    const status = filter === "OWNER_REPLY" ? Moderation.APPROVED : listFilter(filter, Object.values(Moderation))
    const where = { id: recordId, status, pg: { demo: false, ...(q ? nameFilter(q) : {}) }, pendingOwnerReply: filter === "OWNER_REPLY" ? { not: null } : undefined }
    const pagination = pageFor(await db.review.count({ where }), filter)
    navigation = pagination.links
    const reviews = await db.review.findMany({
      where, select: { id: true, text: true, status: true, ownerReply: true, pendingOwnerReply: true, pg: { select: { name: true } }, photo: { select: { reviewId: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], ...pagination.window,
    })
    detail = <><AdminFilters path={path} query={q} status={filter} choices={choices} />
      <Records empty="No matching reviews">{reviews.map((review) => <article key={review.id} className="surface content-panel">
        <h2>{review.pg.name}</h2><p>{review.text}</p><p>{review.status.toLowerCase()}</p>
        {review.photo && <a className="text-button" href={`/api/review-image/${review.id}`} target="_blank" rel="noreferrer">Open review photograph</a>}
        <Decision target={review.id} kind="review" choices={["APPROVED", "REJECTED"].filter((choice) => choice !== review.status)} confirm="I checked the evidence for genuine residency." />
        {review.ownerReply && <section className="room-price"><h3>Published owner response</h3><p>{review.ownerReply}</p>
          {review.status === "APPROVED" && <Decision target={review.id} kind="owner-reply" choices={["REMOVE_REPLY"]} />}</section>}
        {review.status === "APPROVED" && review.pendingOwnerReply && <section className="room-price"><h3>Owner response in moderation</h3><p>{review.pendingOwnerReply}</p>
          <Decision target={review.id} kind="owner-reply" choices={["APPROVED", "REJECTED"]} /></section>}
      </article>)}</Records></>
  } else if (area === "reports") {
    const kind = query.kind === "reviews" ? "reviews" : "listings"
    const resolved = query.status === "RESOLVED"
    const search = q ? findText(q) : undefined
    const where = { resolved, reason: search }
    const pagination = pageFor(kind === "reviews" ? await db.reviewReport.count({ where }) : await db.listingReport.count({ where }), resolved ? "RESOLVED" : undefined, kind)
    navigation = pagination.links
    const ordering = [{ createdAt: "desc" as const }, { id: "asc" as const }]
    const reports = kind === "reviews"
      ? (await db.reviewReport.findMany({ where, include: { review: { select: { id: true, text: true, pg: { select: { name: true } } } } }, orderBy: ordering, ...pagination.window })).map((report) => ({
          ...report, name: report.review.pg.name, excerpt: report.review.text, target: `/admin/reviews?record=${report.review.id}`,
        }))
      : (await db.listingReport.findMany({ where, include: { pg: { select: { id: true, name: true } } }, orderBy: ordering, ...pagination.window })).map((report) => ({
          ...report, name: report.pg.name, excerpt: null, target: `/admin/listings?record=${report.pg.id}`,
        }))
    detail = <>
      <nav className="dashboard-links" aria-label="Report filters">
        <Link className="button secondary compact" href="/admin/reports" aria-current={kind === "listings" ? "page" : undefined}>Listing reports</Link>
        <Link className="button secondary compact" href="/admin/reports?kind=reviews" aria-current={kind === "reviews" ? "page" : undefined}>Review reports</Link>
        <Link className="text-button" href={`${path}?kind=${kind}${resolved ? "" : "&status=RESOLVED"}`}>{resolved ? "Open reports" : "Resolved reports"}</Link>
      </nav>
      <form method="get" action={path} className="history-filter"><input name="kind" type="hidden" value={kind} />
        {resolved && <input name="status" type="hidden" value="RESOLVED" />}
        <label className="sort-field">Report reason <input name="q" type="search" defaultValue={q} maxLength={100} /></label><button className="button secondary compact">Search reports</button>
      </form>
      <Records empty={resolved ? "No resolved reports found" : "No open reports found"}>{reports.map((report) => <article key={report.id} className="surface content-panel">
        <h2>{report.name}</h2><p>{report.reason}</p>{report.excerpt && <p className="secondary-text">{report.excerpt}</p>}
        <Link className="text-button" href={report.target}>{kind === "reviews" ? "Open review" : "Open listing"}</Link>
        {!resolved && <Decision target={report.id} kind={kind === "reviews" ? "review-report" : "listing-report"} choices={["RESOLVE"]} />}
      </article>)}</Records>
    </>
  } else if (area === "offers") {
    const choices = ["ENABLED", "DISABLED"]
    const status = listFilter(query.status, choices)
    const where = { title: q ? findText(q) : undefined, active: status ? status === "ENABLED" : undefined }
    const propertyId = validId(query.property)
    const pagination = pageFor(await db.offer.count({ where }), status)
    navigation = pagination.links
    const [list, options] = await Promise.all([
      db.offer.findMany({ where, include: { pg: { select: { id: true, name: true } } }, orderBy: [{ endsAt: "desc" }, { id: "asc" }], ...pagination.window }),
      db.pG.findMany({ where: { status: "PUBLISHED", demo: false }, select: { id: true, name: true }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 50 }),
    ])
    const linked = propertyId ? await db.pG.findFirst({ where: { id: propertyId, demo: false, status: "PUBLISHED" }, select: { id: true, name: true } }) : null
    const properties = [...new Map([...options, ...list.flatMap((offer) => offer.pg ?? []), ...(linked ? [linked] : [])].map((pg) => [pg.id, pg])).values()]
    detail = <div className="dashboard-list"><section className="surface content-panel"><h2>Add an offer</h2><OfferFields properties={properties} property={linked?.id} /></section>
      <AdminFilters path={path} query={q} status={status} choices={choices} />
      <Records empty="No matching offers">{list.map((offer) => <article key={offer.id} className="surface content-panel">
        <h2>{offer.title}</h2><p>{offer.description}</p><p>{offer.pg?.name ?? "All PGs"} · Ends {formatDate(offer.endsAt.toISOString())} · {offer.active ? (offer.endsAt < new Date() ? "Expired" : "Enabled") : "Disabled"}</p>
        {offer.active && <Decision target={offer.id} kind="disable-offer" choices={["DISABLE"]} />}
        <details className="faq"><summary>Edit offer</summary><OfferFields properties={properties} offer={offer} /></details>
      </article>)}</Records>
    </div>
  } else if (area === "audit") {
    const where = q ? { OR: [{ action: findText(q) }, { subject: findText(q) }, { actor: nameFilter(q) }] } : {}
    const pagination = pageFor(await db.auditLog.count({ where }))
    navigation = pagination.links
    const entries = await db.auditLog.findMany({
      where, include: { actor: { select: { name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], ...pagination.window,
    })
    detail = <><AdminFilters path={path} query={q} />
      <Records empty="No matching administrative actions">{entries.map((entry) => <article key={entry.id} className="surface content-panel">
        <h2>{entry.action}</h2><p>{entry.actor.name} · {formatDate(entry.createdAt.toISOString())}</p><p className="secondary-text">{entry.subject}</p>
        {entry.details && <details className="faq"><summary>Decision notes</summary><p className="preserve-space">{entry.details}</p></details>}
      </article>)}</Records></>
  } else {
    detail = <section className="surface content-panel"><h2>Instance configuration</h2><p>Currency INR · Region India</p><p>Support email {process.env.STUDENTPG_SUPPORT_EMAIL ? "configured" : "pending"}</p><p>Operational settings are managed through deployment environment variables.</p></section>
  }

  return <div className="shell page"><PageTitle title={area ? title : "Admin dashboard"} />{detail}{navigation}</div>
}
