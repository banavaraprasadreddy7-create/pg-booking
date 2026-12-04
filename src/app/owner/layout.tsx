import { AreaNav } from "@/components/area-nav"
import { requireSession } from "@/lib/session"

const items = [
  { href: "/owner", title: "Overview" }, { href: "/owner/properties", title: "My properties" },
  { href: "/owner/add", title: "Add PG" }, { href: "/owner/visits", title: "Visit requests" },
  { href: "/owner/bookings", title: "Booking requests" }, { href: "/owner/reviews", title: "Reviews" },
  { href: "/notifications", title: "Notifications" }, { href: "/profile", title: "Profile" },
]

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession("OWNER")
  return <>{user.owner?.status === "APPROVED" && <div className="shell account-area-nav"><AreaNav label="Owner dashboard" items={items} /></div>}{children}</>
}
