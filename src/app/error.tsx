"use client"

import { EmptyState } from "@/components/ui"

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="shell page"><EmptyState title="StudentPG could not load this page"><button type="button" className="button" onClick={reset}>Try again</button></EmptyState></div>
}
