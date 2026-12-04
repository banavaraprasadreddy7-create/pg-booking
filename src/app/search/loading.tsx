import { PageTitle } from "@/components/ui"

export default function Loading() {
  return <div className="shell page"><PageTitle title="Find a student PG" /><p className="surface info-card" role="status">Loading PGs…</p></div>
}
