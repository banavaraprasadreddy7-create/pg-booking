import Link from "next/link"
import { Tags } from "lucide-react"
import { EmptyState, PageTitle } from "@/components/ui"
import { formatDate } from "@/data/catalog"
import { getOffers } from "@/lib/catalog"

export default async function OffersPage() {
  const offers = await getOffers()
  return <div className="shell page">
    <PageTitle title="PG offers">Current offers on student accommodation.</PageTitle>
    {offers.length ? <div className="cards-grid">{offers.map((offer) => <article className="surface info-card" key={offer.id}>
      <Tags size={21} /><h2>{offer.title}</h2><p>{offer.description}</p><p>Valid until {formatDate(offer.ends)}</p>
      {offer.property && <Link className="text-button" href={`/pg/${offer.property.id}`}>{offer.property.name}</Link>}
    </article>)}</div> : <EmptyState title="No active offers"><Link className="button secondary" href="/search">Browse PGs</Link></EmptyState>}
  </div>
}
