import type { Prisma } from "@prisma/client"
import { amenityOptions, categories, sharingTypes } from "@/data/catalog"
import { changeRoomStatus, saveProperty, saveRoom, uploadPhoto } from "@/app/owner-actions"
import { ActionForm } from "./action-form"

const priceKeys = [
  ["deposit", "Refundable security deposit"], ["foodCharge", "Monthly food charge"], ["electricity", "Monthly electricity charge"],
  ["internet", "Monthly Wi-Fi charge"], ["laundry", "Monthly laundry charge"], ["other", "Other monthly charges"], ["moveInFee", "Non-refundable move-in fee"],
] as const
type EditProperty = Prisma.PGGetPayload<{ include: { amenities: { include: { amenity: true } }; menu: true } }>
type EditRoom = Prisma.RoomTypeGetPayload<{ include: { pricing: true; availability: true } }>
type CityOption = Prisma.CityGetPayload<{ include: { district: { include: { state: true } }; colleges: true } }>

export function PropertyFields({ pg, cities }: { pg?: EditProperty; cities: CityOption[] }) {
  if (!cities.length) return <p>Ask an administrator to configure the city before creating a listing.</p>
  return <ActionForm action={saveProperty.bind(null, pg?.id ?? null)} submit={pg ? "Save as draft" : "Create draft"}>
    <label>PG name<input name="name" required minLength={3} maxLength={100} defaultValue={pg?.name} /></label>
    <label>City<select name="cityId" required defaultValue={pg?.cityId}>{cities.map((city) => <option key={city.id} value={city.id}>{city.name}, {city.district.state.name}</option>)}</select></label>
    <label>Nearby college<select name="collegeId" defaultValue={pg?.collegeId ?? ""}><option value="">None recorded</option>{cities.map((city) => <optgroup label={city.name} key={city.id}>{city.colleges.map((college) => <option value={college.id} key={college.id}>{college.name}</option>)}</optgroup>)}</select></label>
    <label>Locality<input name="locality" required maxLength={100} defaultValue={pg?.locality} /></label>
    <label>Property address<input name="address" required minLength={8} maxLength={300} defaultValue={pg?.address} /></label>
    <label>PG category<select name="category" defaultValue={pg?.category}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
    <label>Description<textarea name="description" required minLength={20} maxLength={2000} defaultValue={pg?.description} /></label>
    <label>House rules<textarea name="rules" required minLength={20} maxLength={2000} defaultValue={pg?.rules} placeholder="Entry times, visitors, notice, deposit refunds and minimum stay" /></label>
    <div className="two-fields"><label>Latitude<input type="number" name="latitude" step="any" min={-90} max={90} defaultValue={pg?.latitude ?? ""} /></label>
      <label>Longitude<input type="number" name="longitude" step="any" min={-180} max={180} defaultValue={pg?.longitude ?? ""} /></label></div>
    <label>Straight-line distance to college (km)<input type="number" name="distance" min={0} max={100} step="any" defaultValue={pg?.distance ?? ""} /></label>
    <label>Nearby public transport and essential services<textarea name="nearby" maxLength={1200} defaultValue={pg?.nearby ?? ""} /><small>Shown after property verification.</small></label>
    <FoodFields pg={pg} />
    <fieldset><legend>Amenities</legend>{amenityOptions.map((name) => <label className="check-field" key={name}><input type="checkbox" name="amenities" value={name}
      defaultChecked={pg?.amenities.some((item) => item.amenity.name === name)} />{name}</label>)}</fieldset>
  </ActionForm>
}

export function FoodFields({ pg }: { pg?: { food: string; meals: string[]; menu: { text: string } | null } }) {
  return <>
    <label>Food options<select name="food" defaultValue={pg?.food ?? "No meals"}>{["No meals", "Vegetarian", "Non-vegetarian", "Veg and non-veg"].map((food) => <option key={food}>{food}</option>)}</select></label>
    <fieldset><legend>Meals served</legend>{["Breakfast", "Lunch", "Dinner"].map((meal) => <label className="check-field" key={meal}><input type="checkbox" name="meals" value={meal} defaultChecked={pg?.meals.includes(meal)} />{meal}</label>)}</fieldset>
    <label>Weekly food menu<textarea name="menu" maxLength={2000} defaultValue={pg?.menu?.text ?? ""} placeholder="Enter the meals available by day" /></label>
  </>
}

export function RoomFields({ pgId, room, excluded = [] }: { pgId: string; room?: EditRoom; excluded?: string[] }) {
  const availableSharing = sharingTypes.filter((value) => !excluded.includes(value))
  if (!room && availableSharing.length === 0) return null
  return <section className="surface content-panel">
    <h2>{room ? `${room.sharing} sharing` : "Add a room type"}</h2>
    {room && !room.active && <p className="secondary-text">Retired room type. Earlier requests remain in your history.</p>}
    <ActionForm action={saveRoom.bind(null, pgId)} submit={room ? "Update room" : "Add room"}>
      {room ? <input type="hidden" name="sharing" value={room.sharing} /> : <label>Sharing type<select name="sharing">{availableSharing.map((value) => <option key={value}>{value}</option>)}</select></label>}
      <input type="hidden" name="availabilityVersion" value={room?.availability?.updatedAt.toISOString() ?? ""} />
      <div className="two-fields"><label>Monthly rent (₹)<input type="number" name="rent" required min={1} max={1000000} defaultValue={room?.pricing?.rent ?? ""} /></label>
        <label>Available beds<input type="number" name="available" required min={0} max={1000} defaultValue={room?.availability?.available ?? 0} /></label></div>
      <p className="secondary-text">Leave unknown charges blank. Use 0 for included items and fees that do not apply.</p>
      <div className="two-fields">{priceKeys.map(([key, label]) => <label key={key}>{label} (₹)<input name={key} type="number" min={0} max={1000000} defaultValue={room?.pricing?.[key] ?? ""} /></label>)}</div>
    </ActionForm>
    {room && <ActionForm action={changeRoomStatus.bind(null, pgId, room.id)} submit={room.active ? "Retire this room type" : "Restore this room type"} secondary>
      <input type="hidden" name="roomAction" value={room.active ? "retire" : "restore"} />
    </ActionForm>}
  </section>
}

export function UploadFields({ pgId }: { pgId: string }) {
  return <ActionForm action={uploadPhoto.bind(null, pgId)} submit="Add photograph">
    <label>Photo type<select name="type">{["EXTERIOR", "BEDROOM", "BATHROOM", "DINING", "KITCHEN", "COMMON", "FOOD"].map((type) => <option key={type} value={type}>{type.charAt(0) + type.slice(1).toLowerCase()}</option>)}</select></label>
    <label>Photo caption<input name="label" required maxLength={100} /></label>
    <label>JPEG, PNG or WebP (up to 4 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
  </ActionForm>
}

