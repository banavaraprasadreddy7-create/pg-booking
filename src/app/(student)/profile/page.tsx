import Link from "next/link"
import { signOut, updateProfile } from "@/app/account-actions"
import { ActionForm } from "@/components/action-form"
import { PageTitle } from "@/components/ui"
import { database } from "@/lib/db"
import { requireSession } from "@/lib/session"

export default async function ProfilePage() {
  const { user } = await requireSession(undefined, "/profile")
  const unread = await database().notification.count({ where: { userId: user.id, readAt: null } })
  return <div className="shell page narrow"><PageTitle title="My profile" />
    <div className="surface content-panel"><h2>Account details</h2><p>{user.email}</p>
      <ActionForm action={updateProfile} submit="Save profile"><label>Name<input name="name" defaultValue={user.name} maxLength={70} required /></label></ActionForm>
      {user.role === "OWNER" && <Link className="text-button" href="/owner">Owner dashboard</Link>}
      {user.role === "ADMIN" && <Link className="text-button" href="/admin">Admin dashboard</Link>}
      <form action={signOut}><button className="button secondary">Log out</button></form>
    </div>
    <div className="surface content-panel"><h2>Notifications</h2><p>{unread ? `${unread} unread` : "You’re all caught up."}</p><Link className="text-button" href="/notifications">Open notifications</Link></div>
  </div>
}
