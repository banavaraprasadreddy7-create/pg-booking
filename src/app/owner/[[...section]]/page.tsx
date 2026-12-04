import Link from "next/link"
import { notFound } from "next/navigation"
import { requestVerification, respondToReview, saveFoodMenu, submitProperty } from "@/app/owner-actions"
import { ActionForm } from "@/components/action-form"
import { FoodFields, PropertyFields, RoomFields } from "@/components/owner-fields"
import { OwnerMedia } from "@/components/owner-media"
import { PageNavigation } from "@/components/page-navigation"
import { RequestHistory, type HistoryQuery } from "@/components/request-history"
import { EmptyState, PageTitle } from "@/components/ui"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"
import { requireSession } from "@/lib/session"

const sections = ["", "properties", "add", "edit", "rooms", "menu", "visits", "bookings", "reviews"]

export default async function OwnerPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<HistoryQuery> }) {
  const { user } = await requireSession("OWNER")
  const { section = [] } = await params
  const [area = "", propertyId] = section
  if (!sections.includes(area) || section.length > 2 || ["edit", "rooms", "menu"].includes(area) !== !!propertyId) notFound()
  if (user.owner?.status !== "APPROVED") return <div className="shell page narrow">
    <PageTitle title="Owner dashboard" />
    <EmptyState title={user.owner?.status === "REJECTED" ? "Owner application declined" : "Owner application pending"}><Link className="text-button" href="/profile">View your profile</Link></EmptyState>
  </div>
  const db = database()
  const ownerFilter = { ownerId: user.id, demo: false }
  const query = await searchParams
  const pageSize = 15
  let detail
  if (!area) {
    const [properties, published, visits, bookings, reviews] = await Promise.all([
      db.pG.count({ where: ownerFilter }),
      db.pG.count({ where: { ...ownerFilter, status: "PUBLISHED" } }),
      db.visitRequest.count({ where: { pg: ownerFilter, status: "PENDING" } }),
      db.bookingRequest.count({ where: { pg: ownerFilter, status: "PENDING" } }),
      db.review.count({ where: { pg: ownerFilter, status: "APPROVED" } }),
    ])
    detail = <div className="cards-grid">{[["My properties", properties], ["Published", published], ["Pending visits", visits], ["Pending bookings", bookings], ["Published reviews", reviews]].map(([title, total]) => <div className="surface info-card" key={title}><h3>{title}</h3><p className="dashboard-count">{total}</p></div>)}</div>
  } else if (area === "properties") {
    const pages = Math.max(1, Math.ceil(await db.pG.count({ where: ownerFilter }) / pageSize))
    const page = Math.min(pageNumber(query.page), pages)
    const listings = await db.pG.findMany({ where: ownerFilter, include: { city: true, verification: true, _count: { select: { rooms: { where: { active: true } }, images: true } } }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize })
    detail = listings.length ? <div className="dashboard-list">{listings.map((pg) => <article key={pg.id} className="surface content-panel">
      <div className="pg-card-title"><h2>{pg.name}</h2><span className="badge">{pg.status.toLowerCase()}</span></div>
      <p>{pg.city.name} · {pg._count.rooms} room types · {pg._count.images} photographs</p>
      <div className="collection-links"><Link className="button secondary" href={`/owner/edit/${pg.id}`}>Edit property</Link><Link className="button secondary" href={`/owner/rooms/${pg.id}`}>Rooms, pricing and availability</Link><Link className="button secondary" href={`/owner/menu/${pg.id}`}>Food menu</Link>
        {pg.status === "PUBLISHED" && <Link className="button secondary" href={`/pg/${pg.id}`}>View listing</Link>}</div>
      {["DRAFT", "REJECTED", "APPROVED"].includes(pg.status) && <ActionForm action={submitProperty.bind(null, pg.id)} submit={pg.status === "APPROVED" ? "Publish approved listing" : "Submit for review"}><input type="hidden" name="action" value={pg.status === "APPROVED" ? "publish" : "review"} /></ActionForm>}
      {pg.status === "PUBLISHED" && !pg.verifiedAt && pg.verification?.status !== "PENDING" && <ActionForm action={requestVerification.bind(null, pg.id)} submit="Request verification" secondary>
        <label>Property information to verify<textarea name="notes" required minLength={20} maxLength={800} placeholder="Share property details for the administrator. Avoid personal documents." /></label>
      </ActionForm>}
      {pg.verification?.status === "PENDING" && <p className="secondary-text">Verification in review</p>}
      {pg.verification?.status === "REJECTED" && <p className="secondary-text">Verification request declined.</p>}
    </article>)}<PageNavigation page={page} pages={pages} label="Property pages" href={(next) => `/owner/properties?page=${next}`} /></div> : <EmptyState title="No properties submitted"><Link className="button" href="/owner/add">Add a PG</Link></EmptyState>
  } else if (area === "add" || area === "edit") {
    const [cities, pg] = await Promise.all([
      db.city.findMany({ include: { district: { include: { state: true } }, colleges: true }, orderBy: { name: "asc" } }),
      propertyId ? db.pG.findFirst({ where: { ...ownerFilter, id: propertyId }, include: { amenities: { include: { amenity: true } }, menu: true, images: { select: { id: true, label: true, type: true, cover: true }, orderBy: [{ cover: "desc" }, { createdAt: "asc" }] } } }) : null,
    ])
    if (propertyId && !pg) notFound()
    const editable = pg?.status !== "SUSPENDED" && pg?.status !== "PENDING"
    detail = editable ? <div className="detail-stack">
      <section className="surface content-panel"><h2>{pg?.name ?? "New PG"}</h2>{pg?.status === "PUBLISHED" && <p className="secondary-text">Changing the property details returns the listing to draft for review.</p>}<PropertyFields pg={pg ?? undefined} cities={cities} /></section>
      {pg && <OwnerMedia pgId={pg.id} images={pg.images} />}
    </div> : <EmptyState title="This listing is locked">Check the listing status in My properties.</EmptyState>
  } else if (area === "rooms") {
    const pg = await db.pG.findFirst({ where: { ...ownerFilter, id: propertyId }, include: { rooms: { include: { pricing: true, availability: true } } } })
    if (!pg) notFound()
    detail = ["PENDING", "SUSPENDED"].includes(pg.status) ? <EmptyState title="This listing is locked">Check the listing status in My properties.</EmptyState>
      : <div className="detail-stack"><h2>{pg.name}</h2>{pg.rooms.map((room) => <RoomFields pgId={pg.id} room={room} key={room.id} />)}<RoomFields pgId={pg.id} excluded={pg.rooms.map((room) => room.sharing)} /></div>
  } else if (area === "menu") {
    const pg = await db.pG.findFirst({ where: { ...ownerFilter, id: propertyId }, include: { menu: true } })
    if (!pg) notFound()
    detail = ["PENDING", "SUSPENDED"].includes(pg.status) ? <EmptyState title="This listing is locked">Check the listing status in My properties.</EmptyState>
      : <section className="surface content-panel"><h2>{pg.name}</h2><p className="secondary-text">Menu updates return the listing to draft for review.</p>
        <ActionForm action={saveFoodMenu.bind(null, pg.id)} submit="Save food menu"><FoodFields pg={pg} /></ActionForm>
      </section>
  } else if (area === "visits" || area === "bookings") {
    detail = <RequestHistory actor="owner" kind={area === "visits" ? "visit" : "booking"} query={query} userId={user.id} path={`/owner/${area}`} />
  } else {
    const where = { pg: ownerFilter, status: "APPROVED" as const }
    const pages = Math.max(1, Math.ceil(await db.review.count({ where }) / pageSize))
    const page = Math.min(pageNumber(query.page), pages)
    const reviews = await db.review.findMany({ where, select: { id: true, text: true, ownerReply: true, pendingOwnerReply: true, pg: { select: { name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize })
    detail = reviews.length ? <div className="dashboard-list">{reviews.map((review) => <article className="surface content-panel" key={review.id}>
      <h2>{review.pg.name}</h2><p>{review.text}</p>
      {review.pendingOwnerReply && <p className="secondary-text">Your latest response is in moderation.</p>}
      <ActionForm action={respondToReview.bind(null, review.id)} submit="Send response for moderation">
        <label>Owner response<textarea name="reply" defaultValue={review.pendingOwnerReply ?? review.ownerReply ?? ""} minLength={10} maxLength={800} required /></label>
      </ActionForm>
    </article>)}<PageNavigation page={page} pages={pages} label="Review pages" href={(next) => `/owner/reviews?page=${next}`} /></div> : <EmptyState title="No published reviews" />
  }
  const title = { properties: "My properties", add: "Add PG", edit: "Edit property", rooms: "Rooms, pricing and availability", menu: "Food menu", visits: "Visit requests", bookings: "Booking requests", reviews: "Reviews" }[area]
  return <div className="shell page"><PageTitle title={title ?? "Owner dashboard"} />{detail}</div>
}
