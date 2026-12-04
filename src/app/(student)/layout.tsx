import { AreaNav } from "@/components/area-nav"
import { readSession } from "@/lib/session"

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await readSession()
  const items = [{ href: "/profile", title: "Profile" }, { href: "/notifications", title: "Notifications" }]
  if (session?.user.role === "STUDENT") items.push(
    { href: "/bookings", title: "Bookings" }, { href: "/visits", title: "Visits" },
    { href: "/my-reviews", title: "Reviews" }, { href: "/favourites", title: "Favourites" },
  )
  return <>{session && <div className="shell narrow account-area-nav"><AreaNav label="Account navigation" items={items} /></div>}{children}</>
}
