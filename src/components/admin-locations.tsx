import Link from "next/link"
import { addLocation } from "@/app/admin-actions"
import { ActionForm } from "./action-form"
import { AdminFilters, findText, Records, RenameLocation, shortSearch } from "./admin-controls"
import { PageNavigation } from "./page-navigation"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"

const pageSize = 15

export async function AdminLocations({ area, params }: { area: "locations" | "colleges"; params: { q?: string; page?: string; kind?: string } }) {
  const db = database()
  const path = `/admin/${area}`
  const kind = area === "colleges" ? "college" : params.kind === "district" ? "district" : "city"
  const q = shortSearch(params.q)
  const where = q ? { name: findText(q) } : {}
  const [states, total] = await Promise.all([
    db.state.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    kind === "district" ? db.district.count({ where }) : kind === "college" ? db.college.count({ where }) : db.city.count({ where }),
  ])
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(pageNumber(params.page), pages)
  const window = { where, orderBy: [{ name: "asc" as const }, { id: "asc" as const }], take: pageSize, skip: (page - 1) * pageSize }

  let rows: { id: string; name: string; area: string }[]
  if (kind === "district") {
    const records = await db.district.findMany({ ...window, select: { id: true, name: true, state: { select: { name: true } } } })
    rows = records.map((item) => ({ ...item, area: item.state.name }))
  } else if (kind === "college") {
    const records = await db.college.findMany({ ...window, select: { id: true, name: true, city: { select: { name: true, district: { select: { state: { select: { name: true } } } } } } } })
    rows = records.map((item) => ({ ...item, area: `${item.city.name}, ${item.city.district.state.name}` }))
  } else {
    const records = await db.city.findMany({ ...window, select: { id: true, name: true, district: { select: { name: true, state: { select: { name: true } } } } } })
    rows = records.map((item) => ({ ...item, area: `${item.district.name} district, ${item.district.state.name}` }))
  }

  return <div className="dashboard-list">
    <section className="surface content-panel"><h2>{area === "locations" ? "Add a district and city" : "Add a college"}</h2>
      <ActionForm action={addLocation} submit="Save location">
        <label>State or union territory<select name="state" required>{states.map((state) => <option key={state.id}>{state.name}</option>)}</select></label>
        <label>District<input name="district" required maxLength={100} /></label>
        <label>City<input name="city" required maxLength={100} /></label>
        <label>College<input name="college" required={area === "colleges"} maxLength={140} /></label>
      </ActionForm>
    </section>
    {area === "locations" && <nav className="dashboard-links" aria-label="Location type">
      <Link className="button secondary compact" href={path} aria-current={kind === "city" ? "page" : undefined}>Cities</Link>
      <Link className="button secondary compact" href={`${path}?kind=district`} aria-current={kind === "district" ? "page" : undefined}>Districts</Link>
    </nav>}
    <AdminFilters path={path} query={q} kind={kind === "district" ? "district" : undefined} />
    <Records empty="No locations found">{rows.map((item) => <article className="surface content-panel" key={item.id}>
      <h2>{item.name}</h2><p>{item.area}</p><RenameLocation item={item} kind={kind} />
    </article>)}</Records>
    <PageNavigation page={page} pages={pages} label="Location pages" href={(next) => `${path}?${new URLSearchParams({ q, kind, page: String(next) })}`} />
  </div>
}
