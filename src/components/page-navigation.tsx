import Link from "next/link"

export function PageNavigation({ page, pages, label, href }: { page: number; pages: number; label: string; href: (page: number) => string }) {
  if (pages <= 1) return null
  return <nav className="paging" aria-label={label}>
    {page > 1 && <Link className="button secondary" href={href(page - 1)}>Previous page</Link>}
    <span>Page {page} of {pages}</span>
    {page < pages && <Link className="button secondary" href={href(page + 1)}>Next page</Link>}
  </nav>
}
