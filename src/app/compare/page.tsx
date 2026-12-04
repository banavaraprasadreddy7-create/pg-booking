import { CompareView } from "@/components/saved-views"
import { PageTitle } from "@/components/ui"

export default function ComparePage() {
  return <div className="shell page"><PageTitle title="Compare PGs">Compare starting rents, deposits, room options and house rules.</PageTitle><CompareView /></div>
}
