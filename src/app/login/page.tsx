import Link from "next/link"
import { logIn } from "@/app/account-actions"
import { ActionForm } from "@/components/action-form"
import { EmptyState, PageTitle } from "@/components/ui"
import { databaseEnabled } from "@/lib/db"
import { returnPath } from "@/lib/return-path"

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = returnPath((await searchParams).next)
  return <div className="shell page narrow"><PageTitle title="Log in to StudentPG" />
    {databaseEnabled ? <div className="surface content-panel">
      <ActionForm action={logIn} submit="Log in">
        {next && <input type="hidden" name="next" value={next} />}
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
      </ActionForm>
      <Link className="text-button" href={next ? `/register?${new URLSearchParams({ next })}` : "/register"}>Create an account</Link>
    </div> : <EmptyState title="Account access is unavailable in this demo"><Link className="button" href="/search">Browse demo PGs</Link></EmptyState>}
  </div>
}
