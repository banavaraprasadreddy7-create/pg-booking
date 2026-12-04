"use client"

import Link from "next/link"
import { GitCompareArrows, Heart } from "lucide-react"
import { useState, useSyncExternalStore } from "react"
import { setFavourite } from "@/app/favourite-actions"
import { useAccountFavourites } from "./saved-provider"

const storage = { save: "studentpg-favourites", compare: "studentpg-compare" }
const change = "studentpg-lists"
function subscribe(callback: () => void) {
  window.addEventListener(change, callback)
  window.addEventListener("storage", callback)
  return () => { window.removeEventListener(change, callback); window.removeEventListener("storage", callback) }
}
function read(key: string) {
  try { return localStorage.getItem(key) ?? "" } catch { return "" }
}
export function usePropertyIds(kind: keyof typeof storage): string[] {
  const value = useSyncExternalStore(subscribe, () => read(storage[kind]), () => "")
  const account = useAccountFavourites()
  if (kind === "save" && account) return account.ids
  return value.split(",").filter(Boolean)
}

export function PropertyAction({ id, kind, iconOnly }: { id: string; kind: keyof typeof storage; iconOnly?: boolean }) {
  const ids = usePropertyIds(kind)
  const account = useAccountFavourites()
  const [message, setMessage] = useState("")
  const [pending, setPending] = useState(false)
  const selected = ids.includes(id)
  const Icon = kind === "save" ? Heart : GitCompareArrows
  const label = kind === "save" ? (selected ? "Remove from favourites" : "Save PG") : (selected ? "Remove from comparison" : "Compare")
  async function toggle() {
    if (kind === "save" && account) {
      setPending(true)
      try {
        if (await setFavourite(id, !selected)) {
          account.update(id, !selected)
          setMessage("")
        } else setMessage("This listing could not be saved to your account.")
      } catch { setMessage("Could not update your favourites. Try again.") }
      finally { setPending(false) }
      return
    }
    if (kind === "compare" && !selected && ids.length >= 3) {
      setMessage("You can compare up to three PGs.")
      return
    }
    try {
      const next = selected ? ids.filter((item) => item !== id) : [...ids, id]
      localStorage.setItem(storage[kind], next.join(","))
      setMessage("")
      window.dispatchEvent(new Event(change))
    } catch { setMessage("Your browser could not save this selection.") }
  }

  return <div className={iconOnly ? "image-action" : "property-action"}>
    <button type="button" className={iconOnly ? "icon-button favourite" : "text-button"} onClick={toggle} aria-label={label} aria-pressed={selected} disabled={pending}>
      <Icon size={18} fill={selected && kind === "save" ? "currentColor" : "none"} />{!iconOnly && label}
    </button>
    {message && <span className="action-message" role="status">{message}</span>}
  </div>
}

export function CompareTray() {
  const ids = usePropertyIds("compare")
  if (!ids.length) return null
  return <div className="compare-tray"><GitCompareArrows size={19} /><span>{ids.length} of 3 selected</span><Link className="button compact" href="/compare">Compare PGs</Link></div>
}
