import { EmptyState, PageTitle } from "@/components/ui"
import { formatDate } from "@/data/catalog"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"
import { requireSession } from "@/lib/session"
import { PageNavigation } from "@/components/page-navigation"

export default async function MyReviewsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { user } = await requireSession("STUDENT", "/my-reviews")
  const where = { userId: user.id }
  const model = database().review
  const pages = Math.max(1, Math.ceil(await model.count({ where }) / 15))
  const page = Math.min(pages, pageNumber((await searchParams).page))
  const reviews = await model.findMany({ where, include: { pg: { select: { name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * 15, take: 15 })
  return <div className="shell page narrow"><PageTitle title="My reviews" />
    {reviews.length ? reviews.map((item) => <article className="surface content-panel" key={item.id}><h2>{item.pg.name}</h2><p>{item.text}</p><p className="secondary-text">{formatDate(item.createdAt.toISOString())} · {item.status.toLowerCase()}</p></article>) : <EmptyState title="No reviews yet">You can review a PG after completing a booking.</EmptyState>}
    <PageNavigation page={page} pages={pages} label="My review pages" href={(next) => `/my-reviews?page=${next}`} />
  </div>
}
