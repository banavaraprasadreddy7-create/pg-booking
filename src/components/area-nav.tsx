"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

export function AreaNav({ label, items }: { label: string; items: { href: string; title: string }[] }) {
  const pathname = usePathname()
  return <nav className="dashboard-links" aria-label={label}>
    {items.map(({ href, title }) => <Link key={href} href={href} className="button secondary compact" aria-current={pathname === href ? "page" : undefined}>{title}</Link>)}
  </nav>
}
