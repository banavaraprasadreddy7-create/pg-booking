import Link from "next/link"
import { markNotificationsRead } from "@/app/account-actions"
import { ActionForm } from "@/components/action-form"
import { PageNavigation } from "@/components/page-navigation"
import { EmptyState, PageTitle } from "@/components/ui"
import { formatDate } from "@/data/catalog"
import { database } from "@/lib/db"
import { pageNumber } from "@/lib/pagination"
import { requireSession } from "@/lib/session"

const pageSize = 15
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string; unread?: string }> }) {
  const { user } = await requireSession(undefined, "/notifications")
  const query = await searchParams
  const unread = query.unread === "1"
  const model = database().notification
  const where = { userId: user.id, readAt: unread ? null : undefined }
  const [total, unreadCount] = await Promise.all([model.count({ where }), model.count({ where: { userId: user.id, readAt: null } })])
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(pageNumber(query.page), pages)
  const notices = await model.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
  })

  return <div className="shell page narrow">
    <PageTitle title="Notifications">{unreadCount ? `${unreadCount} unread` : "You’re all caught up."}</PageTitle>
    <div className="notification-controls">
      <nav className="dashboard-links" aria-label="Filter notifications">
        <Link className="button secondary compact" href="/notifications" aria-current={!unread ? "page" : undefined}>All</Link>
        <Link className="button secondary compact" href="/notifications?unread=1" aria-current={unread ? "page" : undefined}>Unread</Link>
      </nav>
      {unreadCount > 0 && <ActionForm action={markNotificationsRead.bind(null, null)} submit="Mark all as read" secondary />}
    </div>
    {notices.length === 0 ? <EmptyState title={unread ? "No unread notifications" : "No notifications yet"} /> : <ul className="detail-stack">{notices.map((notice) =>
      <li className="surface content-panel" key={notice.id}>
        <div className="pg-card-title"><p>{notice.message}</p>{!notice.readAt && <span className="badge">Unread</span>}</div>
        <p className="secondary-text">{formatDate(notice.createdAt.toISOString())}</p>
        <div className="notification-actions">
          {notice.href && /^\/(?:bookings|visits|my-reviews|owner(?:\/(?:visits|bookings|properties|reviews))?)(?:\?request=[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+)?$/.test(notice.href) &&
            <Link className="text-button" href={notice.href}>View update</Link>}
          {!notice.readAt && <ActionForm action={markNotificationsRead.bind(null, notice.id)} submit="Mark as read" secondary />}
        </div>
      </li>)}</ul>}
    <PageNavigation page={page} pages={pages} label="Notification pages" href={(next) => `/notifications?page=${next}${unread ? "&unread=1" : ""}`} />
  </div>
}
