import Link from "next/link"
import { notFound } from "next/navigation"
import { PageTitle } from "@/components/ui"

const information = {
  about: { title: "About StudentPG", kind: "" },
  help: { title: "Help and support", kind: "" },
  privacy: { title: "Privacy Policy", kind: "privacy" },
  terms: { title: "Terms of Service", kind: "terms" },
  "user-agreement": { title: "User Agreement", kind: "agreement" },
} as const

export default async function InformationPage({ params }: { params: Promise<{ information: string }> }) {
  const { information: slug } = await params
  const entry = information[slug as keyof typeof information]
  if (!Object.hasOwn(information, slug)) notFound()
  const email = process.env.STUDENTPG_SUPPORT_EMAIL
  return <div className="shell page narrow"><PageTitle title={entry.title} />
    {slug === "about" && <div className="surface content-panel"><p>StudentPG helps students and families find paying guest accommodation by college, compare monthly costs and request a visit.</p><Link className="button" href="/search">Find PGs</Link></div>}
    {slug === "help" && <div className="surface content-panel faq">
      <details><summary>How do I find a PG near my college?</summary><p>Enter a college name or locality in the search form. Use the city, budget and room filters to refine your results.</p></details>
      <details><summary>What happens when I request a visit or booking?</summary><p>The owner can accept or decline your request. Visit the property and confirm charges and house rules before committing.</p></details>
      <details><summary>How do I report incorrect listing information?</summary><p>Use the report form on the relevant property page. Sign in to track your accommodation requests.</p></details>
      <details><summary>How do I contact support?</summary>{email ? <p>Email <a href={`mailto:${email}`}>{email}</a>.</p> : <p>A support email has not been configured for this instance.</p>}</details>
    </div>}
    {entry.kind && <div className="surface content-panel">
      <p><strong>Draft template requiring review before a public launch.</strong></p>
      {entry.kind === "privacy" && <p>Account and request information is used to operate the platform. Listing owners see the information needed to respond to requests for their properties. Public reviews display the review and residency status without the reviewer’s contact details.</p>}
      {entry.kind === "terms" && <p>StudentPG provides accommodation discovery and request tools. Confirm a property’s condition, final charges, deposit and refund terms with the property owner before committing.</p>}
      {entry.kind === "agreement" && <p>Users must provide accurate information and respect the privacy of other users. Owners are responsible for keeping their listings, pricing and availability current.</p>}
    </div>}
  </div>
}
