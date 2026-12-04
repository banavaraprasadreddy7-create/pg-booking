"use client"

import { useActionState, type ReactNode } from "react"

export type ActionResult = { message: string; ok: boolean }

export function ActionForm({ action, children, submit, id, className = "field-stack", secondary = false }: {
  action: (previous: ActionResult, form: FormData) => Promise<ActionResult>
  children?: ReactNode; submit: string; id?: string; className?: string; secondary?: boolean
}) {
  const [result, dispatch, pending] = useActionState(action, { message: "", ok: false })
  return <form action={dispatch} className={className} id={id}>
    <fieldset disabled={pending}>{children}<button className={secondary ? "button secondary" : "button"} type="submit">{pending ? "Working…" : submit}</button></fieldset>
    {result.message && <p className={result.ok ? "form-result success" : "form-result error"} role="status">{result.message}</p>}
  </form>
}
