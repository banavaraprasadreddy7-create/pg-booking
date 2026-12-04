import Link from "next/link"
import { adminDecision, renameLocation, saveOffer } from "@/app/admin-actions"
import { ActionForm } from "./action-form"
import { EmptyState } from "./ui"

type Command = Parameters<typeof adminDecision>[0]
const labels: Record<string, string> = {
  APPROVED: "Approve", REJECTED: "Reject", SUSPENDED: "Suspend listing", REINSTATE: "Return to draft",
  SUSPEND: "Suspend account", RESTORE: "Restore account", RESOLVE: "Mark as resolved", DISABLE: "Disable offer",
  REMOVE_REPLY: "Remove published reply",
}

export function Decision({ target, kind, choices, confirm }: { target: string; kind: Command; choices: string[]; confirm?: string }) {
  return <ActionForm action={adminDecision.bind(null, kind, target)} submit="Save decision" secondary>
    <label>Decision<select name="action">{choices.map((choice) => <option key={choice} value={choice}>{labels[choice]}</option>)}</select></label>
    {kind === "verification" && <label>What did you verify?<textarea name="decisionNotes" maxLength={800} placeholder="Record the method and the property facts you confirmed. Omit personal documents or contact details." /></label>}
    {confirm && <label className="check-field"><input type="checkbox" name="checked" />{confirm}</label>}
  </ActionForm>
}

export function Records({ children, empty }: { children: React.ReactNode[]; empty: string }) {
  return children.length ? <div className="dashboard-list">{children}</div> : <EmptyState title={empty} />
}

export const shortSearch = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 100) : ""
export const findText = (query: string) => ({ contains: query, mode: "insensitive" as const })
export function listFilter<T extends string>(value: unknown, choices: readonly T[]) {
  return choices.find((choice) => choice === value)
}

export function AdminFilters({ path, query, status, choices = [], kind }: {
  path: string; query: string; status?: string; choices?: readonly string[]; kind?: string
}) {
  return <form method="get" action={path} className="surface content-panel history-filter admin-filters">
    {kind && <input type="hidden" name="kind" value={kind} />}
    <label className="sort-field">Search <input type="search" name="q" defaultValue={query} maxLength={100} /></label>
    {choices.length > 0 && <label className="sort-field">Status <select name="status" defaultValue={status ?? ""}>
      <option value="">All statuses</option>{choices.map((choice) => <option value={choice} key={choice}>{choice.toLowerCase().replaceAll("_", " ")}</option>)}
    </select></label>}
    <button className="button secondary compact">Apply filters</button>
    <Link className="text-button" href={kind ? `${path}?kind=${kind}` : path}>Clear filters</Link>
  </form>
}

export function RenameLocation({ kind, item }: { kind: Parameters<typeof renameLocation>[0]; item: { id: string; name: string } }) {
  return <details className="faq"><summary>Rename {kind}</summary>
    <ActionForm action={renameLocation.bind(null, kind, item.id)} submit="Save name" secondary>
      <label>New name<input name="name" defaultValue={item.name} minLength={2} maxLength={kind === "college" ? 140 : 100} required /></label>
    </ActionForm>
  </details>
}

type OfferInput = { id: string; pgId: string | null; title: string; description: string; startsAt: Date; endsAt: Date; active: boolean }
const indiaCalendar = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" })
export function OfferFields({ properties, offer, property }: { properties: { id: string; name: string }[]; offer?: OfferInput; property?: string }) {
  return <ActionForm action={saveOffer.bind(null, offer?.id ?? null)} submit={offer ? "Save changes" : "Save offer"}>
    <label>Property<select name="pgId" defaultValue={offer?.pgId ?? property ?? ""}><option value="">All PGs</option>{properties.map((pg) => <option value={pg.id} key={pg.id}>{pg.name}</option>)}</select></label>
    <label>Offer title<input name="title" required maxLength={100} defaultValue={offer?.title} /></label>
    <label>Offer terms<textarea name="description" required minLength={20} maxLength={800} defaultValue={offer?.description} /></label>
    <div className="two-fields"><label>Start date (IST)<input name="starts" type="date" required defaultValue={offer ? indiaCalendar.format(offer.startsAt) : ""} /></label>
      <label>End date (IST)<input name="ends" type="date" required defaultValue={offer ? indiaCalendar.format(offer.endsAt) : ""} /></label></div>
    <label className="check-field"><input type="checkbox" name="active" defaultChecked={offer?.active ?? true} /> Enable during these dates</label>
  </ActionForm>
}
