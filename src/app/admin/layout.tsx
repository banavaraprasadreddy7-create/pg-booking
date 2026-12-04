import { AreaNav } from "@/components/area-nav"
import { requireSession } from "@/lib/session"
import { adminSections } from "./sections"

const items = [...adminSections.map(([area, title]) => ({ href: area ? `/admin/${area}` : "/admin", title })), { href: "/profile", title: "Profile" }]
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSession("ADMIN")
  return <><div className="shell account-area-nav"><AreaNav label="Admin sections" items={items} /></div>{children}</>
}
