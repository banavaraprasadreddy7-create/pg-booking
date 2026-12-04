"use client"

import { useEffect, useRef, useState } from "react"
import "leaflet/dist/leaflet.css"

export function PropertyMap({ latitude, longitude, name }: { latitude: number; longitude: number; name: string }) {
  const url = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`
  const [visible, setVisible] = useState(false)
  return <>
    <div className="collection-links">
      <button type="button" className="button secondary" aria-expanded={visible} onClick={() => setVisible((value) => !value)}>{visible ? "Hide map" : "Show map"}</button>
      <a className="text-button" href={url} target="_blank" rel="noreferrer">Open in OpenStreetMap</a>
    </div>
    {visible && <MapView latitude={latitude} longitude={longitude} name={name} />}
  </>
}

function MapView({ latitude, longitude, name }: { latitude: number; longitude: number; name: string }) {
  const container = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState("")
  useEffect(() => {
    let disposed = false
    let map: import("leaflet").Map | undefined
    void import("leaflet").then((L) => {
      if (disposed || !container.current) return
      map = L.map(container.current, { scrollWheelZoom: false }).setView([latitude, longitude], 15)
      const tiles = L.tileLayer(process.env.NEXT_PUBLIC_OSM_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      })
      tiles.on("tileerror", () => { if (!disposed) setMessage("Some map tiles could not load. You can open the location in OpenStreetMap.") })
      tiles.once("load", () => { if (!disposed) setLoading(false) })
      tiles.addTo(map)
      const caption = document.createElement("span")
      caption.textContent = name
      L.circleMarker([latitude, longitude], { radius: 9, color: "#174cc2", fillOpacity: .85 }).bindPopup(caption).addTo(map)
    }).catch(() => {
      if (disposed) return
      setLoading(false)
      setMessage("The map could not load. You can open the location in OpenStreetMap.")
    })
    return () => { disposed = true; map?.remove() }
  }, [latitude, longitude, name])
  return <>
    <div ref={container} className="property-map" role="region" aria-busy={loading} aria-label={`Map of ${name}`} />
    {(loading || message) && <p className="secondary-text" role="status">{message || "Loading map…"}</p>}
    <p className="secondary-text"><a href="https://www.openstreetmap.org/fixthemap">Report a map issue</a></p>
  </>
}
