export const states = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
  "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand",
  "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra",
  "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal",
]

export const cities = [
  ["Guntur", "Guntur"], ["Vijayawada", "NTR"], ["Visakhapatnam", "Visakhapatnam"],
  ["Tirupati", "Tirupati"], ["Nellore", "Sri Potti Sriramulu Nellore"], ["Kurnool", "Kurnool"],
  ["Anantapur", "Anantapuramu"], ["Kadapa", "YSR"], ["Kakinada", "Kakinada"],
  ["Rajamahendravaram", "East Godavari"], ["Ongole", "Prakasam"], ["Eluru", "Eluru"],
  ["Srikakulam", "Srikakulam"], ["Vizianagaram", "Vizianagaram"],
].map(([name, district]) => ({ name, district, state: "Andhra Pradesh" }))

cities.push({ name: "Hyderabad", district: "Hyderabad", state: "Telangana" })

export const colleges = [
  { name: "Andhra University", city: "Visakhapatnam" },
  { name: "K L University", city: "Vijayawada" },
  { name: "Sri Venkateswara University", city: "Tirupati" },
  { name: "JNTU Kakinada", city: "Kakinada" },
  { name: "Acharya Nagarjuna University", city: "Guntur" },
  { name: "Osmania University", city: "Hyderabad" },
]
