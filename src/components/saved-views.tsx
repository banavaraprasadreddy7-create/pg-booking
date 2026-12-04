"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { PropertyCard } from "./pg-card"
import { PropertyAction, usePropertyIds } from "./property-actions"
import { EmptyState } from "./ui"
import { formatPrice, rating, roomCosts, type Property } from "@/data/catalog"

function useSavedListings(ids: string[]) {
  const query = new URLSearchParams(ids.map((id) => ["id", id])).toString()
  const [attempt, setAttempt] = useState(0)
  const key = `${attempt}:${query}`
  const [result, setResult] = useState<{ key: string; properties: Property[] | null }>()
  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    void fetch(`/api/catalog?${query}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Catalogue unavailable")
      const properties: Property[] = await response.json()
      if (!controller.signal.aborted) setResult({ key, properties })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ key, properties: null })
    })
    return () => controller.abort()
  }, [key, query])
  return {
    loading: !!query && key !== result?.key,
    failed: !!query && key === result?.key && result.properties === null,
    properties: key === result?.key ? result.properties ?? [] : [],
    retry: () => setAttempt((current) => current + 1),
  }
}

function SavedListingsStatus({ state }: { state: ReturnType<typeof useSavedListings> }) {
  return state.loading ? <p className="surface info-card" role="status">Loading listings…</p>
    : <EmptyState title="Listings could not be loaded"><button className="button secondary" type="button" onClick={state.retry}>Try again</button></EmptyState>
}

const favouritePageSize = 12
export function FavouritesView() {
  const ids = usePropertyIds("save")
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(ids.length / favouritePageSize))
  const current = Math.min(page, pages)
  const state = useSavedListings(ids.slice((current - 1) * favouritePageSize, current * favouritePageSize))
  return <>
    {state.loading || state.failed ? <SavedListingsStatus state={state} /> : state.properties.length
      ? <div className="cards-grid">{state.properties.map((property) => <PropertyCard property={property} key={property.id} />)}</div>
      : <EmptyState title={ids.length ? "These saved listings are currently unavailable" : "Your favourites are empty"}><Link className="button" href="/search">Browse PGs</Link></EmptyState>}
    {pages > 1 && <nav className="paging" aria-label="Favourites pages">
      <button className="button secondary" type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous page</button>
      <span>Page {current} of {pages}</span>
      <button className="button secondary" type="button" disabled={current === pages} onClick={() => setPage(current + 1)}>Next page</button>
    </nav>}
  </>
}

function information(property: Property) {
  const room = [...property.rooms].sort((a, b) => a.rent - b.rent)[0]
  const costs = room ? roomCosts(room) : null
  const display = (amount: number | null | undefined) => amount == null ? "Pending" : formatPrice(amount)
  return [
    display(room?.rent), display(room?.deposit), display(costs?.monthly), display(costs?.initial),
    property.distance === null ? "Pending" : `${property.distance} km to ${property.college} (straight line)`,
    property.rooms.map((item) => item.sharing).join(", ") || "Pending", property.food,
    rating(property, "food")?.toFixed(1) ?? "Not rated yet",
    rating(property, "maintenance")?.toFixed(1) ?? "Not rated yet",
    rating(property, "cleanliness")?.toFixed(1) ?? "Not rated yet",
    property.amenities.join(", ") || "Pending",
    property.rooms.some((item) => item.beds > 0) ? "Beds available" : "No beds listed",
    property.verified ? "Verified" : "Verification pending", property.rules,
  ]
}

const comparisonFields = ["Monthly rent from", "Refundable deposit", "Total monthly cost", "Initial move-in cost", "College distance", "Room sharing", "Meals", "Food rating", "Maintenance rating", "Cleanliness rating", "Amenities", "Availability", "Verification", "House rules"]

export function CompareView() {
  const ids = usePropertyIds("compare").slice(0, 3)
  const state = useSavedListings(ids)
  if (state.loading || state.failed) return <SavedListingsStatus state={state} />
  const chosen = state.properties
  const values = chosen.map(information)
  return <>{chosen.length ? <div className="table-scroll surface" tabIndex={0} aria-label="PG comparison table"><table className="comparison">
    <thead><tr><th scope="col">Details</th>{chosen.map((property) => <th scope="col" key={property.id}>
      {property.demo && <span className="badge demo">Demo listing</span>}
      <Link href={`/pg/${property.id}`}>{property.name}</Link><PropertyAction id={property.id} kind="compare" />
    </th>)}</tr></thead>
    <tbody>{comparisonFields.map((field, index) => <tr key={field} className={new Set(values.map((item) => item[index])).size > 1 ? "comparison-difference" : undefined}><th scope="row">{field}</th>{values.map((item, col) => <td key={chosen[col].id}>{item[index] || "Pending"}</td>)}</tr>)}</tbody>
  </table></div> : <EmptyState title="Choose PGs to compare">Select Compare on up to three listings to see their details side by side.<br /><Link href="/search" className="button">Browse PGs</Link></EmptyState>}
    {ids.filter((id) => !chosen.some((property) => property.id === id)).map((id) => <div key={id} className="collection-links"><p>A selected listing is unavailable.</p><PropertyAction id={id} kind="compare" /></div>)}
  </>
}
