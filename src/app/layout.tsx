import type { Metadata } from "next"
import { SiteNav } from "@/components/navigation"
import { brand } from "@/config/site"
import { readSession } from "@/lib/session"
import { getLocations } from "@/lib/catalog"
import { database } from "@/lib/db"
import { SavedProvider } from "@/components/saved-provider"
import "./globals.css"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { default: `${brand} | Find a PG near your college`, template: `%s | ${brand}` },
  description: "Discover and compare student PG accommodation by college, location, and monthly budget.",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [session, locations] = await Promise.all([readSession(), getLocations()])
  const [saved, unread] = session ? await Promise.all([
    database().favourite.findMany({ where: { userId: session.user.id }, select: { pgId: true }, orderBy: [{ createdAt: "desc" }, { pgId: "asc" }] }),
    database().notification.count({ where: { userId: session.user.id, readAt: null } }),
  ]) : [null, 0]
  return <html lang="en-IN">
    <body>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SavedProvider initial={saved?.map((entry) => entry.pgId) ?? null} key={session?.user.id ?? "guest"}>
        <SiteNav user={session ? { name: session.user.name, role: session.user.role, unread } : null} locations={locations} />
        <main id="main-content">{children}</main>
      </SavedProvider>
    </body>
  </html>
}
