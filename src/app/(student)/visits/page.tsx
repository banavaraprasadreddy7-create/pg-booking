import { RequestHistory, type HistoryQuery } from "@/components/request-history"
import { PageTitle } from "@/components/ui"
import { requireSession } from "@/lib/session"

export default async function VisitsPage({ searchParams }: { searchParams: Promise<HistoryQuery> }) {
  const { user } = await requireSession("STUDENT", "/visits")
  return <div className="shell page narrow"><PageTitle title="My visit requests" />
    <RequestHistory kind="visit" query={await searchParams} actor="student" userId={user.id} path="/visits" />
  </div>
}
