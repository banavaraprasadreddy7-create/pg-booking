"use client"

import { Building2, ChevronDown, IndianRupee, MapPin, Mic, Search, UsersRound } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react"
import { categories } from "@/data/catalog"
import type { Locations } from "@/lib/catalog"

export type LocationSelection = { state: string; district: string; city: string }
const emptyLocation: LocationSelection = { state: "", district: "", city: "" }

function readSelection() {
  try {
    const value = localStorage.getItem("studentpg-location") ?? ""
    if (!value) return ""
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== "object") return ""
    for (const name of ["state", "district", "city"]) {
      if (typeof (parsed as Record<string, unknown>)[name] !== "string") return ""
    }
    return value
  } catch { return "" }
}

function subscribe(listener: () => void) {
  window.addEventListener("studentpg-location", listener)
  window.addEventListener("storage", listener)
  return () => {
    window.removeEventListener("studentpg-location", listener)
    window.removeEventListener("storage", listener)
  }
}

export function rememberLocation(location: LocationSelection) {
  try {
    localStorage.setItem("studentpg-location", JSON.stringify(location))
    window.dispatchEvent(new Event("studentpg-location"))
  } catch { /* Browsing still works when storage is restricted. */ }
}

type SpeechResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> }
type Recognition = {
  lang: string
  onresult: ((event: SpeechResult) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  abort: () => void
}
function getRecognition() {
  const speechWindow = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}
const browserSubscribe = () => () => {}

export function SearchBox({ locations, voice = false, onSubmit }: { locations: Locations; voice?: boolean; onSubmit?: () => void }) {
  const remembered = useSyncExternalStore(subscribe, readSelection, () => "")
  return <SearchFields key={remembered} locations={locations} voice={voice} onSubmit={onSubmit}
    initial={remembered ? JSON.parse(remembered) as LocationSelection : emptyLocation} />
}

function SearchFields({ locations, voice, initial, onSubmit }: { locations: Locations; voice: boolean; initial: LocationSelection; onSubmit?: () => void }) {
  const router = useRouter()
  const initialState = locations.states.includes(initial.state) ? initial.state : ""
  const [state, setState] = useState(initialState)
  const [cityChoice, setCityChoice] = useState(() => {
    const matching = locations.cities.find((entry) => entry.name === initial.city && entry.state === initialState && entry.district === initial.district)
    return matching ? cityOptionValue(matching) : ""
  })
  const [query, setQuery] = useState("")
  const [speechStatus, setSpeechStatus] = useState("")
  const [listening, setListening] = useState(false)
  const activeRecognition = useRef<Recognition | null>(null)
  const supportsVoice = useSyncExternalStore(browserSubscribe, () => !!getRecognition(), () => false)
  const visibleCities = locations.cities.filter((entry) => !state || entry.state === state)
  const selectedCity = visibleCities.find((entry) => cityOptionValue(entry) === cityChoice)
  const visibleColleges = locations.colleges.filter((entry) => (!state || entry.state === state) &&
    (!selectedCity || (entry.city === selectedCity.name && entry.district === selectedCity.district)))
  const nameCounts = new Map<string, number>()
  for (const entry of visibleCities) nameCounts.set(entry.name, (nameCounts.get(entry.name) ?? 0) + 1)

  useEffect(() => () => { stopRecognition(activeRecognition.current) }, [])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    const form = new FormData(event.currentTarget)
    for (const [key, value] of form.entries()) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim())
    }
    if (selectedCity) {
      params.set("city", selectedCity.name)
      params.set("district", selectedCity.district)
    }
    rememberLocation({ state, city: selectedCity?.name ?? "", district: selectedCity?.district ?? "" })
    onSubmit?.()
    router.push(params.size ? `/search?${params}` : "/search")
  }

  function listen() {
    const Speech = getRecognition()
    if (!Speech || activeRecognition.current) return
    const recognition = new Speech()
    activeRecognition.current = recognition
    recognition.lang = "en-IN"
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript
      if (!transcript) return
      setQuery(transcript.slice(0, 100))
      setSpeechStatus("Voice search added to the search field.")
    }
    recognition.onerror = () => { setSpeechStatus("Voice search could not start. You can type your search.") }
    recognition.onend = () => {
      activeRecognition.current = null
      setListening(false)
      setSpeechStatus((current) => current === "Listening…" ? "Voice search ended. You can type your search." : current)
    }
    try { recognition.start(); setListening(true); setSpeechStatus("Listening…") }
    catch { activeRecognition.current = null; setSpeechStatus("Voice search could not start. You can type your search.") }
  }

  return <form className="search-box" aria-label="Search PGs" action="/search" onSubmit={search}>
    <label className="search-field"><span><MapPin size={16} /> State</span>
      <span className="select-wrap"><select name="state" value={state} onChange={(event) => { setState(event.target.value); setCityChoice("") }}>
        <option value="">Any state</option>
        {locations.states.map((name) => <option key={name}>{name}</option>)}
      </select><ChevronDown size={15} /></span>
    </label>
    <label className="search-field"><span><Building2 size={16} /> City</span>
      <span className="select-wrap"><select aria-label="City" value={cityChoice} onChange={(event) => {
        const selected = visibleCities.find((entry) => cityOptionValue(entry) === event.target.value)
        setCityChoice(event.target.value)
        if (selected) setState(selected.state)
      }}>
        <option value="">{state && !visibleCities.length ? "No cities listed" : "Any city"}</option>
        {visibleCities.map((entry) => <option key={cityOptionValue(entry)} value={cityOptionValue(entry)}>{(nameCounts.get(entry.name) ?? 0) > 1 ? `${entry.name}, ${entry.district}, ${entry.state}` : entry.name}</option>)}
      </select><ChevronDown size={15} /></span>
    </label>
    <label className="search-field college-field"><span><Search size={16} /> College or locality</span>
      <input name="q" list={voice ? "dialog-colleges" : "home-colleges"} placeholder="e.g. Andhra University" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} />
      <datalist id={voice ? "dialog-colleges" : "home-colleges"}>{[...new Set(visibleColleges.map((college) => college.name))].map((name) => <option key={name} value={name} />)}</datalist>
    </label>
    <label className="search-field"><span><UsersRound size={16} /> PG category</span>
      <span className="select-wrap"><select name="category"><option value="">Any category</option>{categories.map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={15} /></span>
    </label>
    <label className="search-field"><span><IndianRupee size={16} /> Monthly budget</span>
      <span className="select-wrap"><select name="max"><option value="">Any budget</option><option value="5000">Up to ₹5,000</option><option value="7000">Up to ₹7,000</option><option value="9000">Up to ₹9,000</option><option value="12000">Up to ₹12,000</option></select><ChevronDown size={15} /></span>
    </label>
    <button className="button search-submit"><Search size={19} /> Search PGs</button>
    {voice && supportsVoice && <div className="voice-control">
      <button type="button" className="button secondary" onClick={listening ? () => {
        stopRecognition(activeRecognition.current)
        activeRecognition.current = null
        setListening(false)
        setSpeechStatus("Microphone stopped.")
      } : listen}><Mic size={18} /> {listening ? "Stop listening" : "Use microphone"}</button>
      <p role="status">{speechStatus || "Your browser may process audio for this search."}</p>
    </div>}
  </form>
}

function cityOptionValue(city: { state: string; district: string; name: string }) {
  return JSON.stringify([city.state, city.district, city.name])
}

function stopRecognition(recognition: Recognition | null) {
  if (!recognition) return
  recognition.onresult = null
  recognition.onerror = null
  recognition.onend = null
  try { recognition.abort() } catch { /* The browser may already have stopped listening. */ }
}
