"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

const AccountFavourites = createContext<{ ids: string[]; update: (id: string, save: boolean) => void } | null>(null)

export const useAccountFavourites = () => useContext(AccountFavourites)

export function SavedProvider({ children, initial }: { children: ReactNode; initial: string[] | null }) {
  const [ids, setIds] = useState(initial ?? [])
  function update(id: string, save: boolean) {
    setIds((current) => save ? [...new Set([...current, id])] : current.filter((item) => item !== id))
  }
  return <AccountFavourites.Provider value={initial ? { ids, update } : null}>{children}</AccountFavourites.Provider>
}
