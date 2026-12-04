import Link from "next/link"
import type { ReactNode } from "react"

export function SectionHeading({ title, description, href, linkLabel }: { title: string; description?: string; href?: string; linkLabel?: string }) {
  return <div className="section-heading">
    <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {href && <Link className="section-link" href={href}>{linkLabel ?? "View all"}</Link>}
  </div>
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty-state surface"><h2>{title}</h2>{children && <div>{children}</div>}</div>
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="page-title"><h1>{title}</h1>{children && <p>{children}</p>}</div>
}
