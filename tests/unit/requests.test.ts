import { describe, expect, it } from "vitest"
import { allowedTransitions } from "@/lib/requests"
import { checkPassword, hashPassword } from "@/lib/passwords"
import { returnPath } from "@/lib/return-path"

describe("request statuses", () => {
  it("limits status decisions by role and stops transitions for terminal statuses", () => {
    expect(allowedTransitions("student", "PENDING")).toEqual(["CANCELLED"])
    expect(allowedTransitions("owner", "PENDING")).toEqual(["ACCEPTED", "REJECTED"])
    expect(allowedTransitions("owner", "ACCEPTED")).toEqual(["CANCELLED", "COMPLETED"])
    for (const status of ["REJECTED", "CANCELLED", "COMPLETED"] as const) {
      expect(allowedTransitions("student", status)).toEqual([])
      expect(allowedTransitions("owner", status)).toEqual([])
    }
  })
})

describe("password hashing", () => {
  it("uses distinct salts and checks credentials", async () => {
    const input = "Example passphrase for a test"
    const [first, second] = await Promise.all([hashPassword(input), hashPassword(input)])
    expect(first).not.toBe(second)
    expect(await checkPassword(input, first)).toBe(true)
    expect(await checkPassword("incorrect", first)).toBe(false)
    expect(await checkPassword(input, undefined)).toBe(false)
  })
})

describe("sign-in return destinations", () => {
  it("keeps request and account links within StudentPG", () => {
    expect(returnPath("/pg/bluebell-student-living/request?review=qa-review")).toBe("/pg/bluebell-student-living/request?review=qa-review")
    expect(returnPath("/visits?status=CANCELLED")).toBe("/visits?status=CANCELLED")
    for (const target of ["https://example.com", "//example.com", "/\\example.com", "/login", "/admin", "/pg/sample/../../admin"]) {
      expect(returnPath(target)).toBeUndefined()
    }
  })
})
