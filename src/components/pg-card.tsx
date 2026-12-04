import Image from "next/image"
import Link from "next/link"
import { BedDouble, Building2, MapPin, Utensils } from "lucide-react"
import { formatDate, formatPrice, rating, reviewCount, type Property } from "@/data/catalog"
import { PropertyAction } from "./property-actions"

export function PropertyCard({ property }: { property: Property }) {
  const room = [...property.rooms].sort((a, b) => a.rent - b.rent)[0]
  const image = property.images[0]
  const overall = rating(property, "overall")
  const food = rating(property, "food")
  const maintenance = rating(property, "maintenance")
  const beds = property.rooms.reduce((sum, item) => sum + item.beds, 0)
  return <article className="pg-card surface">
    <div className="pg-image">
      {image ? <Image src={image.src} alt={image.label} fill sizes="(max-width: 590px) 94vw, (max-width: 1000px) 46vw, 390px" /> : <Building2 size={36} aria-hidden="true" />}
      <div className="card-badges">{property.demo ? <span className="badge demo">Demo listing</span>
        : <span className={property.verified ? "badge verified" : "badge"}>{property.verified ? "Verified" : "Unverified"}</span>}</div>
      <PropertyAction id={property.id} kind="save" iconOnly />
    </div>
    <div className="pg-card-body">
      <div className="pg-card-title"><span className="category">{property.category}{property.category === "Co-living" ? "" : " PG"}</span><span className={beds ? "available" : "unavailable"}>{beds ? `${beds} ${beds === 1 ? "bed" : "beds"} available` : "Currently full"}</span></div>
      <h3><Link href={`/pg/${property.id}`}>{property.name}</Link></h3>
      <p className="icon-text"><MapPin size={16} />{property.locality}, {property.city}</p>
      {property.distance !== null && <p className="secondary-text">{property.distance} km straight-line distance to {property.college}</p>}
      <div className="card-amenities"><span><BedDouble size={16} /> {room ? `${room.sharing} sharing` : "Room details pending"}</span><span><Utensils size={15} /> {property.food}</span></div>
      <p className="card-ratings">{overall === null ? "Not rated yet" : `${overall.toFixed(1)}/5 overall`} · {reviewCount(property)} reviews<br />Food {food?.toFixed(1) ?? "—"} · Maintenance {maintenance?.toFixed(1) ?? "—"}</p>
      <div className="price-row"><div>{room && <><strong>{formatPrice(room.rent)}</strong> <span>/ month</span></>}<small>Updated {formatDate(property.updated)}</small></div>
        <Link className="button secondary compact" href={`/pg/${property.id}`}>View details</Link>
      </div>
      <PropertyAction id={property.id} kind="compare" />
    </div>
  </article>
}
