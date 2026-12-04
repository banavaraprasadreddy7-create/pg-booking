"use client"

import { ArrowLeft, BadgeHelp, BedDouble, Bell, Building2, CalendarDays, ChevronRight, CircleUserRound, GitCompareArrows, Heart, House, IndianRupee, MapPin, Menu, Search, Tags, X } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { brand, socialLinks } from "@/config/site"
import type { Locations } from "@/lib/catalog"
import { rememberLocation, SearchBox } from "./search-box"

type Stage = "menu" | "state" | "city" | "college"
const legal = [["User Agreement", "user-agreement"], ["Privacy Policy", "privacy"], ["Terms of Service", "terms"]]

export function SiteNav({ user, locations }: { user: { name: string; role: string; unread: number } | null; locations: Locations }) {
  const drawer = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLDialogElement>(null)
  const pathname = usePathname()
  const router = useRouter()
  const [stage, setStage] = useState<Stage>("menu")
  const [filter, setFilter] = useState("")
  const [state, setState] = useState("")
  const [city, setCity] = useState("")
  const [district, setDistrict] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const login = user ? "/profile" : "/login"
  const browse = pathname === "/search"
  const offers = pathname === "/offers"
  const drawerTitle = { menu: "Menu", state: "Select a state or union territory", city: state, college: city }[stage]
  const cityList = locations.cities.filter((item) => item.state === state)
  const collegeList = locations.colleges.filter((item) => item.city === city && item.state === state && item.district === district)
  const matches = (value: string) => value.toLowerCase().includes(filter.trim().toLowerCase())

  function go(next: Stage) { setFilter(""); setStage(next) }
  function finish(college = "", selectedCity = city, selectedDistrict = district) {
    rememberLocation({ state, city: selectedCity, district: selectedDistrict })
    const params = new URLSearchParams({ state })
    if (selectedDistrict) params.set("district", selectedDistrict)
    if (selectedCity) params.set("city", selectedCity)
    if (college) params.set("college", college)
    drawer.current?.close()
    router.push(`/search?${params}`)
  }

  return <>
    <header className="site-header">
      <div className="shell header-row">
        <button className="icon-button menu-button" type="button" aria-label="Open menu" onClick={() => { go("menu"); drawer.current?.showModal() }}><Menu size={22} /></button>
        <Link href="/" className="brand"><span className="brand-mark"><BedDouble size={22} strokeWidth={2.4} /></span>{brand}</Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <Link href="/search" aria-current={browse ? "page" : undefined}>Find PGs</Link>
          <Link href="/offers" aria-current={offers ? "page" : undefined}>Offers</Link>
          <Link href="/compare">Compare</Link>
        </nav>
        <Link href={login} className="sign-in"><CircleUserRound size={18} /> <span>{user ? "My profile" : "Login / Sign Up"}</span></Link>
      </div>
    </header>
    <nav className="bottom-nav" aria-label="Mobile navigation">
      <Link href="/" aria-current={pathname === "/" ? "page" : undefined}><House size={21} />Home</Link>
      <button type="button" aria-current={browse ? "page" : undefined} onClick={() => { setSearchOpen(true); search.current?.showModal() }}><span className="bottom-search"><Search size={23} /></span>Search</button>
      <Link href="/offers" aria-current={offers ? "page" : undefined}><Tags size={21} />Offers</Link>
    </nav>
    <dialog className="drawer" ref={drawer} aria-labelledby="drawer-title" onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      <div className="drawer-panel">
        <div className="dialog-bar">
          {stage !== "menu" && <button className="icon-button" onClick={() => go(stage === "state" ? "menu" : stage === "city" ? "state" : "city")} aria-label="Back"><ArrowLeft size={21} /></button>}
          <h2 id="drawer-title">{drawerTitle}</h2>
          <button className="icon-button" aria-label="Close menu" onClick={() => drawer.current?.close()}><X size={21} /></button>
        </div>
        {stage === "menu" ? <>
          <Link className="drawer-login" href={login} onClick={() => drawer.current?.close()}><CircleUserRound size={27} /><span><strong>{user ? user.name : "Login / Sign Up now"}</strong><small>Find your ideal PG accommodation</small></span></Link>
          <Link className="drawer-row" href={user?.role === "OWNER" ? "/owner/bookings" : user?.role === "ADMIN" ? "/admin/bookings" : "/bookings"} onClick={() => drawer.current?.close()}><CalendarDays />View / Manage Bookings<ChevronRight className="drawer-arrow" /></Link>
          {user && <Link className="drawer-row" href="/notifications" onClick={() => drawer.current?.close()}><Bell /><span>Notifications{user.unread > 0 && <small>{user.unread} unread</small>}</span><ChevronRight className="drawer-arrow" /></Link>}
          <button className="drawer-row" type="button" onClick={() => go("state")}><span className="india-flag" aria-hidden="true">🇮🇳</span>Country India<ChevronRight className="drawer-arrow" /></button>
          <div className="drawer-row"><IndianRupee />Currency INR</div>
          <Link className="drawer-row" href="/offers" onClick={() => drawer.current?.close()}><Tags />Offers<ChevronRight className="drawer-arrow" /></Link>
          <Link className="drawer-row" href="/favourites" onClick={() => drawer.current?.close()}><Heart />Favourites<ChevronRight className="drawer-arrow" /></Link>
          <Link className="drawer-row" href="/compare" onClick={() => drawer.current?.close()}><GitCompareArrows />Compare PGs<ChevronRight className="drawer-arrow" /></Link>
          <Link className="drawer-row" href="/help" onClick={() => drawer.current?.close()}><BadgeHelp />Help and Support<ChevronRight className="drawer-arrow" /></Link>
          {user?.role === "OWNER" && <Link className="drawer-row" href="/owner" onClick={() => drawer.current?.close()}><Building2 />Owner dashboard</Link>}
          {user?.role === "ADMIN" && <Link className="drawer-row" href="/admin" onClick={() => drawer.current?.close()}><Building2 />Admin dashboard</Link>}
          <div className="drawer-footer">
            {socialLinks.length > 0 && <div className="footer-links">{socialLinks.map((link) => <a key={link.name} href={link.href} rel="noreferrer">{link.name}</a>)}</div>}
            <div className="footer-links">{legal.map(([title, href]) => <Link key={href} href={`/${href}`} onClick={() => drawer.current?.close()}>{title}</Link>)}</div>
          </div>
        </> : <>
          <label className="drawer-search"><Search size={18} /><input key={stage} autoFocus type="search" aria-label={stage === "state" ? "Search states" : stage === "city" ? "Search cities or districts" : "Search colleges or localities"} placeholder={stage === "state" ? "Search states" : stage === "city" ? "Search cities or districts" : "Search colleges or localities"} value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
          {stage === "state" && locations.states.filter(matches).map((name) => <button key={name} className="drawer-row" onClick={() => { setState(name); setCity(""); setDistrict(""); go("city") }}>{name}<ChevronRight className="drawer-arrow" /></button>)}
          {stage === "state" && !locations.states.some(matches) && <p className="drawer-empty">No states match your search.</p>}
          {stage === "city" && <>
            {cityList.filter((item) => matches(item.name) || matches(item.district)).map((item) => <button key={`${item.district}/${item.name}`} className="drawer-row" onClick={() => { setCity(item.name); setDistrict(item.district); go("college") }}><MapPin /><span><strong>{item.name}</strong><small>{item.district} district · {item.count ? `${item.count} ${item.count === 1 ? "listing" : "listings"}` : "No listings yet"}</small></span><ChevronRight className="drawer-arrow" /></button>)}
            {!cityList.some((item) => matches(item.name) || matches(item.district)) && <p className="drawer-empty">{cityList.length ? "No cities match your search." : "We don’t have supported cities in this state yet."}</p>}
            <button className="button secondary" onClick={() => finish("", "", "")}>Search all of {state}</button>
          </>}
          {stage === "college" && <>
            {collegeList.filter((item) => matches(item.name)).map((item) => <button key={item.name} className="drawer-row" onClick={() => finish(item.name)}><span>{item.name}<small>{item.count ? `${item.count} ${item.count === 1 ? "listing" : "listings"}` : "No listings yet"}</small></span><ChevronRight className="drawer-arrow" /></button>)}
            {!collegeList.some((item) => matches(item.name)) && <p className="drawer-empty">No matching colleges listed. You can still search by locality.</p>}
            {filter.trim() && <button className="button secondary" onClick={() => {
              const params = new URLSearchParams({ state, city, district, q: filter.trim() })
              rememberLocation({ state, city, district })
              drawer.current?.close()
              router.push(`/search?${params}`)
            }}>Search for “{filter.trim()}”</button>}
            <button className="button secondary" onClick={() => finish()}>Search all of {city}</button>
          </>}
        </>}
      </div>
    </dialog>
    <dialog className="search-dialog" ref={search} aria-labelledby="search-dialog-title" onClose={() => setSearchOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      <div className="search-dialog-inner">
        <div className="dialog-bar"><h2 id="search-dialog-title">Find a PG</h2><button className="icon-button" aria-label="Close search" onClick={() => search.current?.close()}><X size={21} /></button></div>
        {searchOpen && <SearchBox locations={locations} voice onSubmit={() => search.current?.close()} />}
      </div>
    </dialog>
  </>
}
