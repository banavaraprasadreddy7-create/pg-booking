import { setPhotoCover, removePropertyPhoto } from "@/app/owner-actions"
import { ActionForm } from "./action-form"
import { UploadFields } from "./owner-fields"

type Photo = { id: string; label: string; type: string; cover: boolean }

export function OwnerMedia({ pgId, images }: { pgId: string; images: Photo[] }) {
  return <section className="surface content-panel">
    <h2>Photographs</h2>
    <p className="secondary-text">Adding or removing a photograph sends the listing back to draft for review.</p>
    {images.length > 0 && <ul className="detail-stack owner-photos">{images.map((image) => (
      <li className="room-price" key={image.id}>
        <div className="pg-card-title"><strong>{image.label}</strong>{image.cover && <span className="badge">Cover photo</span>}</div>
        <p className="secondary-text">{image.type.toLowerCase()}</p>
        <a href={`/api/private-photo/${image.id}`} target="_blank" rel="noreferrer" className="text-button">Open photograph</a>
        {!image.cover && <ActionForm action={setPhotoCover.bind(null, pgId, image.id)} submit="Use as cover" secondary />}
        <details className="faq"><summary>Remove photo</summary><ActionForm action={removePropertyPhoto.bind(null, pgId, image.id)} submit="Remove photograph" secondary>
          <label className="check-field"><input type="checkbox" name="confirmed" required /> Remove this photograph from the listing.</label>
        </ActionForm></details>
      </li>
    ))}</ul>}
    <UploadFields pgId={pgId} />
  </section>
}
