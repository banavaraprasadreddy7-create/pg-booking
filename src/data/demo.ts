import { cities } from "./locations"
import type { Property } from "./catalog"

const sample = [
  { id: "bluebell-student-living", name: "Bluebell Student Living", city: "Visakhapatnam", locality: "Waltair", category: "Co-living", college: "Andhra University", rent: 6500, deposit: 5000, sharing: "Double", beds: 4, image: "room-blue", food: "Veg and non-veg", amenities: ["Wi-Fi", "Laundry", "Drinking water", "Power backup"] },
  { id: "terracotta-house", name: "Terracotta House", city: "Vijayawada", locality: "Benz Circle", category: "Girls", college: "K L University", rent: 5800, deposit: 4000, sharing: "Triple", beds: 3, image: "room-clay", food: "Vegetarian", amenities: ["Wi-Fi", "Attached bathroom", "Drinking water", "Security"] },
  { id: "sage-campus-home", name: "Sage Campus Home", city: "Tirupati", locality: "Balaji Colony", category: "Boys", college: "Sri Venkateswara University", rent: 7200, deposit: 6000, sharing: "Single", beds: 2, image: "room-sage", food: "No meals", amenities: ["Wi-Fi", "Air conditioning", "Attached bathroom", "Parking"] },
  { id: "the-courtyard-pg", name: "The Courtyard PG", city: "Kakinada", locality: "Ramanayyapeta", category: "Co-living", college: "JNTU Kakinada", rent: 5200, deposit: 4500, sharing: "Double", beds: 5, image: "room-clay", food: "Vegetarian", amenities: ["Laundry", "Drinking water", "Power backup"] },
  { id: "grove-student-rooms", name: "Grove Student Rooms", city: "Guntur", locality: "Namburu", category: "Girls", college: "Acharya Nagarjuna University", rent: 4900, deposit: 3000, sharing: "Four or more", beds: 0, image: "room-sage", food: "Vegetarian", amenities: ["Wi-Fi", "Laundry", "Security"] },
]

export const demoProperties: Property[] = sample.map((entry) => {
  const city = cities.find((item) => item.name === entry.city)!
  return {
    ...entry, state: city.state, district: city.district,
    address: `${entry.locality}, ${entry.city} (illustrative location)`,
    description: "A fictional example of a furnished student PG with space to study and options for a monthly stay.",
    images: [{ src: `/images/${entry.image}.webp`, label: "AI-generated room illustration" }],
    rooms: [{ id: `${entry.id}-room`, sharing: entry.sharing, beds: entry.beds, rent: entry.rent,
      deposit: entry.deposit, foodCharge: 0, electricity: null, internet: 0, laundry: entry.amenities.includes("Laundry") ? 300 : 0, other: 0, moveInFee: 0 }],
    meals: entry.food === "No meals" ? [] : ["Breakfast", "Dinner"],
    menu: null, rules: "Sample house rules: entry until 10 pm. Visitors sign in at reception. One month’s notice applies. Deposit refund terms are confirmed before moving in.",
    updated: "2026-11-12T00:00:00.000Z", created: "2026-11-10T00:00:00.000Z",
    distance: null, latitude: null, longitude: null, demo: true, verified: false, reviews: [],
  }
})
