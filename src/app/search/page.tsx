import Link from "next/link"
import { CompareTray } from "@/components/property-actions"
import { PropertyCard } from "@/components/pg-card"
import { SearchFilters, SortBy } from "@/components/search-filters"
import { EmptyState, PageTitle } from "@/components/ui"
import { getLocations } from "@/lib/catalog"
import { getCatalogPage } from "@/lib/catalog-search"
import { PAGE_SIZE, parseFilters, queryHref, type Query } from "@/lib/search"

export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  const filters = parseFilters(query)
  const [{ total, page, properties }, locations] = await Promise.all([getCatalogPage(filters), getLocations()])
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasCityCoverage = !filters.city || locations.cities.some((city) =>
    city.count && city.name === filters.city && (!filters.state || city.state === filters.state) && (!filters.district || city.district === filters.district))
  const location = filters.college || filters.city || filters.district || filters.state
  const active = Object.entries(query).filter(([key, value]) => key !== "sort" && key !== "page" && value)
  return <div className="shell page">
    <PageTitle title={location ? `PGs in and around ${location}` : "Find a student PG"}>Compare student accommodation by location, monthly rent and facilities.</PageTitle>
    <div className="results-layout">
      <SearchFilters key={JSON.stringify(query)} query={query} filters={filters} locations={locations} />
      <section aria-label="PGs" className="search-results">
        <div className="result-bar"><strong>{total} {total === 1 ? "PG" : "PGs"} found</strong><SortBy query={query} selected={filters.sort} /></div>
        {active.length > 0 && <div className="active-filters" aria-label="Active filters">{active.map(([key, value]) => <Link className="badge" key={key} href={queryHref(query, { [key]: undefined, page: undefined })} aria-label={`Remove ${key} filter`}>{Array.isArray(value) ? value.join(", ") : value === "1" ? key : ["min", "max"].includes(key) ? `${key === "min" ? "From" : "Up to"} ₹${value}` : value} ×</Link>)}</div>}
        {properties.length ? <div className="cards-grid result-grid">{properties.map((property) => <PropertyCard key={property.id} property={property} />)}</div>
          : <EmptyState title="No PGs found">{hasCityCoverage ? "Try another city or adjust your filters." : "This city has no published listings yet."}<br /><Link className="button secondary" href="/search">Clear filters</Link></EmptyState>}
        {pageCount > 1 && <nav className="paging" aria-label="Search pages">
          {page > 1 && <Link className="button secondary" href={queryHref(query, { page: String(page - 1) })}>Previous</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link className="button secondary" href={queryHref(query, { page: String(page + 1) })}>Next</Link>}
        </nav>}
      </section>
    </div>
    <CompareTray />
  </div>
}
