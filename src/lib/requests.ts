import type { RequestStatus } from "@prisma/client"

const transitions = {
  student: { PENDING: ["CANCELLED"], ACCEPTED: ["CANCELLED"] },
  owner: { PENDING: ["ACCEPTED", "REJECTED"], ACCEPTED: ["CANCELLED", "COMPLETED"] },
} satisfies Record<string, Partial<Record<RequestStatus, RequestStatus[]>>>

export function allowedTransitions(actor: keyof typeof transitions, status: RequestStatus): readonly RequestStatus[] {
  const choices: Partial<Record<RequestStatus, RequestStatus[]>> = transitions[actor]
  return choices[status] ?? []
}

export function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date())
}
