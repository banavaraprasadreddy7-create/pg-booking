import Link from "next/link"
import { register } from "@/app/account-actions"
import { ActionForm } from "@/components/action-form"
import { EmptyState, PageTitle } from "@/components/ui"
import { databaseEnabled } from "@/lib/db"
import { returnPath } from "@/lib/return-path"

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = returnPath((await searchParams).next)
  return <div className="shell page narrow"><PageTitle title="Create a StudentPG account" />
    {databaseEnabled ? <div className="surface content-panel">
      <ActionForm action={register} submit="Create account">
        {next && <input type="hidden" name="next" value={next} />}
        <label>Name<input name="name" autoComplete="name" required maxLength={70} /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /><small>Use at least 12 characters.</small></label>
        <label>Account type<select name="role"><option value="STUDENT">Student or family member</option><option value="OWNER">PG owner or manager</option></select></label>
        <label>Age range<select name="age" defaultValue="" required><option value="" disabled>Choose age range</option><option value="minor">Under 18</option><option value="adult">18 or older</option></select></label>
      </ActionForm>
      <Link className="text-button" href={next ? `/login?${new URLSearchParams({ next })}` : "/login"}>Already registered? Log in</Link>
    </div> : <EmptyState title="Registration is unavailable in this demo"><Link className="button" href="/search">Browse demo PGs</Link></EmptyState>}
  </div>
}
