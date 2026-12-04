import { RequestHistory, type HistoryQuery } from "@/components/request-history"
import { PageTitle } from "@/components/ui"
import { requireSession } from "@/lib/session"

export default async function BookingsPage({ searchParams }: { searchParams: Promise<HistoryQuery> }) {
  const { user } = await requireSession("STUDENT", "/bookings")
  return <div className="shell page narrow"><PageTitle title="My bookings" />
    <RequestHistory kind="booking" query={await searchParams} actor="student" userId={user.id} path="/bookings" />
  </div>
}
