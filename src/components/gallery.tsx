"use client"

import Image from "next/image"
import { Building2, X } from "lucide-react"
import { useRef, useState } from "react"
import type { Property } from "@/data/catalog"

export function Gallery({ images, name = "Property photographs" }: { images: Property["images"]; name?: string }) {
  const [selected, setSelected] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  const photo = images[selected]
  if (!photo) return <div className="detail-placeholder surface"><Building2 size={32} />Room photographs pending</div>
  return <section className="gallery" aria-label={name}>
    <button className="gallery-main" onClick={() => modal.current?.showModal()} aria-label={`Enlarge ${photo.label}`}>
      <Image src={photo.src} alt={photo.label} fill sizes="(max-width: 900px) 94vw, 780px" preload={selected === 0 && name === "Property photographs"} />
      <span className="badge">{photo.label}</span>
    </button>
    {images.length > 1 && <div className="gallery-thumbs">{images.map((item, index) => <button key={item.src} aria-label={item.label} aria-pressed={index === selected} onClick={() => setSelected(index)}><Image src={item.src} alt="" fill sizes="90px" /></button>)}</div>}
    <dialog className="gallery-dialog" ref={modal} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }} aria-label="Full-size property photograph">
      <div><button className="icon-button" onClick={() => modal.current?.close()} aria-label="Close photograph"><X /></button><Image src={photo.src} alt={photo.label} fill sizes="95vw" /></div>
    </dialog>
  </section>
}
