import Link from "next/link"
import { ChevronLeft, MapPin, Star, Check, Utensils } from "lucide-react"
import { notFound } from "next/navigation"
import { Gallery } from "@/components/gallery"
import { CompareTray, PropertyAction } from "@/components/property-actions"
import { PropertyMap } from "@/components/property-map"
import { RequestControls } from "@/components/request-controls"
import { formatDate, formatPrice, rating, reviewCategories, reviewCount, roomCosts, type Room, type RatingKey } from "@/data/catalog"
import { getProperty, REVIEWS_PER_PAGE } from "@/lib/catalog"
import { pageNumber } from "@/lib/pagination"

const charges = [
  ["Monthly rent", "rent"], ["Food charge", "foodCharge"], ["Electricity", "electricity"],
  ["Wi-Fi", "internet"], ["Laundry", "laundry"], ["Other monthly charges", "other"],
  ["Refundable security deposit", "deposit"], ["Non-refundable move-in fee", "moveInFee"],
] satisfies [string, keyof Room][]

export default async function PropertyDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reviewPage?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const requestedPage = pageNumber(query.reviewPage)
  const property = await getProperty(id, requestedPage)
  if (!property) notFound()
  const overall = rating(property, "overall")
  const count = reviewCount(property)
  const reviewPages = Math.max(1, Math.ceil(count / REVIEWS_PER_PAGE))
  const reviewPage = Math.min(requestedPage, reviewPages)
  const foodPhotos = property.images.filter((photo) => photo.type === "FOOD")
  const known = (amount: number | null) => amount === null ? "Ask the owner" : formatPrice(amount)
  return <div className="shell page">
    <Link className="text-button back-link" href="/search"><ChevronLeft size={18} /> Browse PGs</Link>
    <div className="page-title">
      <div className="detail-badges">{property.demo ? <span className="badge demo">Demo listing</span>
        : <span className={property.verified ? "badge verified" : "badge"}>{property.verified ? "Verified" : "Unverified"}</span>}
        <span className="badge">{property.category}</span></div>
      <h1>{property.name}</h1><p className="icon-text"><MapPin size={17} /> {property.address}</p>
      <p className="icon-text"><Star size={17} /> {overall === null ? "Not rated yet" : `${overall.toFixed(1)}/5`} · {count} reviews</p>
    </div>
    <div className="details-layout">
      <Gallery images={property.images} />
      <div className="detail-stack">
        <section className="surface content-panel"><h2>About the PG</h2><p>{property.description}</p><p className="secondary-text">Updated {formatDate(property.updated)}</p></section>
        <section className="surface content-panel">
          <h2>Room pricing</h2>
          {property.rooms.length === 0 && <p>Room and price details are pending.</p>}
          <div className="room-grid">{property.rooms.map((room) => {
            const costs = roomCosts(room)
            return <article className="room-price" key={room.id}><h3>{room.sharing} sharing</h3>
              <p className={room.beds ? "available" : "unavailable"}>{room.beds ? `${room.beds} available` : "Currently full"}</p>
              <dl className="cost-list">{charges.map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{known(room[key] as number | null)}</dd></div>)}
                <div className="cost-total"><dt>Total monthly cost</dt><dd>{costs.monthly === null ? `At least ${formatPrice(costs.knownMonthly)}` : formatPrice(costs.monthly)}</dd></div>
                <div className="cost-total"><dt>Initial move-in cost</dt><dd>{costs.initial === null ? "Awaiting charges" : formatPrice(costs.initial)}</dd></div>
              </dl>
            </article>
          })}</div>
        </section>
        <section className="surface content-panel"><h2 className="icon-text"><Utensils size={21} /> Meals and menu</h2><p>{property.food}</p>
          {property.meals.length > 0 && <p>{property.meals.join(" · ")}</p>}
          {property.menu && <p className="preserve-space">{property.menu}</p>}
          <p className="secondary-text">Food rating {rating(property, "food")?.toFixed(1) ?? "pending"}</p>
          <p className="secondary-text">{(["foodTaste", "foodHygiene", "foodQuantity"] as const).map((key) => `${reviewCategories[key]}: ${rating(property, key)?.toFixed(1) ?? "—"}`).join(" · ")}</p>
          {foodPhotos.length > 0 && <Gallery images={foodPhotos} name="Food photographs" />}
        </section>
        <section className="surface content-panel"><h2>Facilities</h2>{property.amenities.length ? <ul className="amenity-list">{property.amenities.map((value) => <li key={value}><Check size={17} />{value}</li>)}</ul> : <p>Facilities are pending.</p>}</section>
        <section className="surface content-panel"><h2>House rules</h2><p className="preserve-space">{property.rules || "Ask the owner for entry timings, visitor policy, notice and deposit terms."}</p></section>
        <section className="surface content-panel"><h2>Location</h2><p>{property.address}</p>
          {property.college && <p>{property.college}{property.distance !== null ? ` · ${property.distance} km straight-line distance` : " · Distance pending"}</p>}
          {property.latitude !== null && property.longitude !== null && <PropertyMap latitude={property.latitude} longitude={property.longitude} name={property.name} />}
          {property.nearby && <><h3>Nearby transport and essentials</h3><p className="preserve-space">{property.nearby}</p></>}
        </section>
        <section className="surface content-panel" id="reviews"><h2>Student reviews</h2>
          {count === 0 ? <p>Not rated yet.</p> : <>
            <p>{[5, 4, 3, 2, 1].map((value) => `${value}★ ${property.reviewSummary ? property.reviewSummary.distribution[value] ?? 0 : property.reviews.filter((review) => review.ratings.overall === value).length}`).join(" · ")}</p>
            <dl className="cost-list">{Object.entries(reviewCategories).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{rating(property, key as RatingKey)?.toFixed(1) ?? "—"}</dd></div>)}</dl>
            {property.reviews.map((review) => <article className="review" key={review.id}><h3>{review.ratings.overall}/5 · {formatDate(review.date)}</h3>
              {review.resident && <span className="badge verified">Verified resident</span>}<p>{review.text}</p>
              <p className="secondary-text">{Object.entries(review.ratings).map(([key, score]) => `${reviewCategories[key as RatingKey]} ${score}/5`).join(" · ")}</p>
              {review.photo && <a className="text-button" href={review.photo} target="_blank" rel="noreferrer">Open review photograph</a>}
              {review.ownerReply && <p><strong>Owner response</strong> {review.ownerReply}</p>}
              <Link className="text-button" href={`/pg/${id}/request?review=${review.id}`}>Report review</Link>
            </article>)}
            {reviewPages > 1 && <nav className="paging" aria-label="Review pages">
              {reviewPage > 1 && <Link className="button secondary" href={`?reviewPage=${reviewPage - 1}#reviews`}>Previous reviews</Link>}
              <span>Page {reviewPage} of {reviewPages}</span>
              {reviewPage < reviewPages && <Link className="button secondary" href={`?reviewPage=${reviewPage + 1}#reviews`}>Next reviews</Link>}
            </nav>}
          </>}
          {!property.demo && <Link className="text-button" href={`/pg/${id}/request#write-review`}>Write a review</Link>}
        </section>
      </div>
      <aside className="detail-stack detail-aside">
        <RequestControls property={property} />
        <section className="surface content-panel"><h2>Save for later</h2><PropertyAction id={id} kind="save" /><PropertyAction id={id} kind="compare" />
          {!property.demo && <Link className="text-button" href={`/pg/${id}/request#report`}>Report incorrect information</Link>}
        </section>
      </aside>
    </div>
    <CompareTray />
  </div>
}
