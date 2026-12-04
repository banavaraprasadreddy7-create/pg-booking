export const categories = ["Boys", "Girls", "Co-living"] as const
export const sharingTypes = ["Single", "Double", "Triple", "Four or more"] as const
export const amenityOptions = ["Wi-Fi", "Laundry", "Air conditioning", "Attached bathroom", "Parking", "Drinking water", "Power backup", "Security"] as const
export const reviewCategories = {
  overall: "Overall experience", room: "Room quality", food: "Food quality",
  cleanliness: "Cleanliness", bathroom: "Bathroom hygiene", maintenance: "Maintenance",
  safety: "Safety arrangements", staff: "Staff behaviour", value: "Value for money",
  foodTaste: "Food taste", foodHygiene: "Food hygiene", foodQuantity: "Food quantity",
} as const
export type RatingKey = keyof typeof reviewCategories
export const optionalRatings = new Set<RatingKey>(["food", "foodTaste", "foodHygiene", "foodQuantity"])
export type Room = {
  id: string; sharing: string; beds: number; rent: number; deposit: number | null;
  foodCharge: number | null; electricity: number | null; internet: number | null;
  laundry: number | null; other: number | null; moveInFee: number | null
}
export type PublicReview = {
  id: string; ratings: Partial<Record<RatingKey, number>>; text: string; date: string;
  resident: boolean; ownerReply: string | null; photo?: string
}
export type Property = {
  id: string; name: string; state: string; city: string; district: string; locality: string;
  address: string; category: string; description: string; images: { src: string; label: string; type?: string }[];
  rooms: Room[]; food: string; meals: string[]; menu: string | null; amenities: string[];
  rules: string; college: string | null; distance: number | null; latitude: number | null;
  longitude: number | null; updated: string; created: string; demo: boolean; verified: boolean;
  reviews: PublicReview[]; nearby?: string | null
  reviewSummary?: { count: number; averages: Partial<Record<RatingKey, number>>; distribution: Record<number, number> }
}
export type Offer = { id: string; title: string; description: string; ends: string; property: { id: string; name: string } | null }

export const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount)
export const formatDate = (date: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(date))
export function rating(property: Property, key: RatingKey) {
  if (property.reviewSummary) return property.reviewSummary.averages[key] ?? null
  const values = property.reviews.flatMap((review) => review.ratings[key] ?? [])
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

export function reviewCount(property: Property) {
  return property.reviewSummary?.count ?? property.reviews.length
}

export function roomCosts(room: Room) {
  const charges = [room.foodCharge, room.electricity, room.internet, room.laundry, room.other]
  const known = charges.reduce<number>((total, charge) => total + (charge ?? 0), room.rent)
  const monthly = charges.includes(null) ? null : known
  return {
    monthly, knownMonthly: known,
    initial: monthly === null || room.deposit === null || room.moveInFee === null ? null : monthly + room.deposit + room.moveInFee,
  }
}
