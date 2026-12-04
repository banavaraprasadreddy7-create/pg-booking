"use client"

import Link from "next/link"
import { SlidersHorizontal } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import { amenityOptions, categories, sharingTypes } from "@/data/catalog"
import type { Locations } from "@/lib/catalog"
import { queryHref, sortLabels, type Filters, type Query } from "@/lib/search"

function SelectField({ label, name, initial, values, empty = "All", onChange }: { label: string; name: string; initial: string; values: readonly string[]; empty?: string; onChange?: (value: string) => void }) {
  return <label>{label}<select name={name} key={initial} defaultValue={initial} onChange={(event) => onChange?.(event.target.value)}>
    <option value="">{empty}</option>{values.map((value) => <option key={value}>{value}</option>)}
  </select></label>
}
function Check({ checked, name, label, value = "1" }: { checked: boolean; name: string; label: string; value?: string }) {
  return <label className="check-field"><input type="checkbox" defaultChecked={checked} name={name} value={value} />{label}</label>
}

export function SearchFilters({ query, filters, locations }: { query: Query; filters: Filters; locations: Locations }) {
  const router = useRouter()
  const [state, setState] = useState(filters.state)
  const [district, setDistrict] = useState(filters.district)
  const [city, setCity] = useState(filters.city)
  const [college, setCollege] = useState(filters.college)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktop, setDesktop] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(min-width: 901px)")
    function update() { setDesktop(media.matches) }
    media.addEventListener("change", update)
    update()
    return () => media.removeEventListener("change", update)
  }, [])
  const regional = locations.cities.filter((entry) => !state || entry.state === state)
  const districts = [...new Set(regional.map((entry) => entry.district))]
  const allowedCities = regional.filter((entry) => !district || entry.district === district).map((entry) => entry.name)
  const colleges = locations.colleges.filter((entry) => city ? entry.city === city : allowedCities.includes(entry.city)).map((entry) => entry.name)
  const unique = (options: string[]) => [...new Set(options)]
  const count = Object.keys(query).filter((key) => key !== "sort" && key !== "page" && query[key]).length

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.append(key, value.trim())
    }
    setMobileOpen(false)
    router.push(params.size ? `/search?${params}` : "/search")
  }

  return <details className="surface filters" open={desktop || mobileOpen}>
    <summary onClick={(event) => { event.preventDefault(); setMobileOpen(!mobileOpen) }}><SlidersHorizontal size={18} /> Filters{count ? ` (${count})` : ""}</summary>
    <form className="field-stack" action="/search" onSubmit={apply}>
      <label>Search<input name="q" type="search" maxLength={100} placeholder="College, locality or PG" defaultValue={filters.q} /></label>
      <SelectField label="State" name="state" values={locations.states} initial={state} onChange={(value) => { setState(value); setDistrict(""); setCity(""); setCollege("") }} />
      <SelectField label="District" name="district" values={districts} initial={district} onChange={(value) => { setDistrict(value); setCity(""); setCollege("") }} />
      <SelectField label="City" name="city" values={unique(allowedCities)} initial={city} onChange={(value) => { setCity(value); setCollege("") }} />
      <SelectField label="College" name="college" values={unique(colleges)} initial={college} />
      <label>Locality<input name="locality" maxLength={100} placeholder="Any locality" defaultValue={filters.locality} /></label>
      <SelectField label="PG category" name="category" values={categories} initial={filters.category} />
      <SelectField label="Sharing type" name="sharing" values={sharingTypes} initial={filters.sharing} />
      <div className="two-fields"><label>Min rent (₹)<input name="min" type="number" min={0} defaultValue={filters.min || ""} /></label><label>Max rent (₹)<input name="max" type="number" min={0} defaultValue={filters.max || ""} /></label></div>
      <SelectField label="Meal options" name="food" values={["Vegetarian", "Non-vegetarian", "Veg and non-veg", "No meals"]} initial={filters.food} />
      <Check name="included" checked={filters.included} label="Meals included in rent" />
      <fieldset><legend>Amenities</legend>{amenityOptions.map((amenity) => <Check key={amenity} name="amenities" checked={filters.amenities.includes(amenity)} label={amenity} value={amenity} />)}</fieldset>
      <label>Max straight-line distance to college (km)<input name="maxDistance" type="number" min={0} step=".1" defaultValue={filters.maxDistance || ""} /></label>
      <SelectField label="Minimum overall rating" name="overall" values={["2", "3", "4", "5"]} initial={String(filters.overall || "")} />
      <SelectField label="Minimum food rating" name="foodRating" values={["2", "3", "4", "5"]} initial={String(filters.foodRating || "")} />
      <SelectField label="Minimum maintenance rating" name="maintenance" values={["2", "3", "4", "5"]} initial={String(filters.maintenance || "")} />
      <Check name="verified" checked={filters.verified} label="Verified PGs" />
      <Check name="available" checked={filters.available} label="Available beds" />
      <input type="hidden" name="sort" value={filters.sort} />
      <button className="button">Apply filters</button>
      <Link className="button secondary" href="/search">Clear filters</Link>
    </form>
  </details>
}

export function SortBy({ query, selected }: { query: Query; selected: Filters["sort"] }) {
  const router = useRouter()
  return <label className="sort-field">Sort by <select aria-label="Sort by" value={selected} onChange={(event) => router.push(queryHref(query, { sort: event.target.value, page: undefined }))}>
    {Object.entries(sortLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
  </select></label>
}
