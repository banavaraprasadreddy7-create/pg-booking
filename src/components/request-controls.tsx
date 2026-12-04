import Link from "next/link"
import type { Property } from "@/data/catalog"

export function RequestControls({ property }: { property: Property }) {
  return <section className="surface content-panel">
    <h2>Visit or book</h2>
    {property.demo ? <p className="secondary-text">Visit and booking requests are unavailable for demo listings.</p>
      : <Link className="button" href={`/pg/${property.id}/request`}>Request a visit or booking</Link>}
  </section>
}
