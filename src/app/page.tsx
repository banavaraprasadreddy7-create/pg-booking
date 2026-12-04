import Image from "next/image"
import Link from "next/link"
import { BedDouble, CalendarDays, ChevronRight, GitCompareArrows, GraduationCap, Search } from "lucide-react"
import { CompareTray } from "@/components/property-actions"
import { PropertyCard } from "@/components/pg-card"
import { SearchBox } from "@/components/search-box"
import { SectionHeading } from "@/components/ui"
import { getHomeCollections, getLocations, getOffers } from "@/lib/catalog"

const steps = [
  { icon: Search, title: "Search near campus", text: "Start with your college, city or monthly budget." },
  { icon: GitCompareArrows, title: "Compare your options", text: "Review rent, deposits, meals and house rules side by side." },
  { icon: CalendarDays, title: "Request a visit", text: "See the room and confirm the terms before you decide." },
]

export default async function Home() {
  const [locations, { recent, verified, affordable }, offers] = await Promise.all([getLocations(), getHomeCollections(), getOffers(3)])
  const campuses = locations.colleges.filter((college) => college.count > 0).sort((a, b) => b.count - a.count).slice(0, 4)

  return <div className="shell home">
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-main">
        <div className="hero-copy">
          <span className="service-label"><BedDouble size={18} /> PGs</span>
          <h1 id="hero-title">Find your PG<br /> <em>near campus.</em></h1>
          <p>Find student accommodation by college, compare monthly costs, and request a visit before you decide.</p>
        </div>
        <div className="hero-image">
          <Image src="/images/room-blue.webp" alt="Illustration of a shared student room with two beds and a study desk" fill sizes="(max-width: 720px) 90vw, 560px" preload />
          <span>Illustrative room</span>
        </div>
      </div>
      <div className="hero-search" aria-label="Search PGs"><SearchBox locations={locations} /></div>
    </section>
    {campuses.length > 0 && <section className="home-section">
      <SectionHeading title="Browse by college" description="Start your search around campus." href="/search" linkLabel="Explore PGs" />
      <div className="campus-grid">{campuses.map((college, index) => <Link className="campus-card" key={`${college.state}/${college.district}/${college.city}/${college.name}`} href={`/search?${new URLSearchParams({ college: college.name, city: college.city, district: college.district, state: college.state })}`}>
        <div className={`campus-icon campus-icon-${index}`}><GraduationCap size={22} /></div><div><h3>{college.name}</h3><p>{college.city}</p></div><ChevronRight size={18} className="campus-chevron" />
      </Link>)}</div>
    </section>}
    {recent.length > 0 && <section className="home-section">
      <SectionHeading title="Recently added PGs" description={recent.every((property) => property.demo) ? "Explore fictional listings to try the search and comparison tools." : undefined} href="/search?sort=recent" />
      <div className="cards-grid">{recent.map((property) => <PropertyCard property={property} key={property.id} />)}</div>
    </section>}
    {verified.length > 0 && <section className="home-section">
      <SectionHeading title="Verified PGs" href="/search?verified=1" />
      <div className="cards-grid">{verified.map((property) => <PropertyCard property={property} key={property.id} />)}</div>
    </section>}
    {affordable.length > 0 && <section className="home-section">
      <SectionHeading title="PGs up to ₹5,000 a month" href="/search?max=5000" />
      <div className="cards-grid">{affordable.map((property) => <PropertyCard property={property} key={property.id} />)}</div>
    </section>}
    {offers.length > 0 && <section className="home-section"><SectionHeading title="Available offers" href="/offers" /><div className="cards-grid">{offers.slice(0, 3).map((offer) => <div className="surface info-card" key={offer.id}><h3>{offer.title}</h3><p>{offer.description}</p></div>)}</div></section>}
    <section className="home-section">
      <SectionHeading title="How StudentPG works" />
      <div className="cards-grid">{steps.map(({ icon: Icon, title, text }) => <div className="surface info-card" key={title}><Icon size={24} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></div>)}</div>
    </section>
    <footer className="site-footer"><strong>StudentPG</strong><nav aria-label="Footer"><Link href="/about">About</Link><Link href="/help">Help and support</Link><Link href="/privacy">Privacy</Link></nav></footer>
    <CompareTray />
  </div>
}
