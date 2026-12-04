import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"

const saltBytes = 16
const keyBytes = 64
const options = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
export function derivePassword(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyBytes, options, (error, key) => error ? reject(error) : resolve(key))
  })
}

export async function hashPassword(password: string) {
  const salt = randomBytes(saltBytes)
  const key = await derivePassword(password, salt)
  return `${salt.toString("hex")}:${key.toString("hex")}`
}

export async function checkPassword(password: string, hash: string | undefined) {
  const [storedSalt = "", storedKey = ""] = hash?.split(":") ?? []
  const salt = storedSalt.length === saltBytes * 2 ? Buffer.from(storedSalt, "hex") : Buffer.alloc(saltBytes)
  const key = await derivePassword(password, salt)
  const expected = Buffer.from(storedKey, "hex")
  return expected.length === keyBytes && timingSafeEqual(expected, key)
}
