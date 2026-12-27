import { Schema } from "effect"
import { IsoDate, addDays } from "./date.ts"
import type { DeliveryMethod, OrderStatus } from "./lifecycle.ts"
import { returnDeadline } from "./pricing.ts"
import { type ProductKind, WifiTier, rentalRules } from "./product.ts"
import { StaffOrder } from "./staff.ts"

export const Work = Schema.Literals(["prepare", "hand_over", "receive", "inspect", "chase", "esim"])
export type Work = typeof Work.Type

export const OperationsTask = Schema.Struct({
  ...StaffOrder.fields,
  delivery: Schema.Literals(["courier", "booth", "office", "email"]),
  quantity: Schema.Int,
  work: Work,
  due: IsoDate,
  units: Schema.Array(Schema.String),
})
export type OperationsTask = typeof OperationsTask.Type

export const OperationsDay = Schema.Struct({ date: IsoDate, out: Schema.Int, back: Schema.Int })
export type OperationsDay = typeof OperationsDay.Type

export const FleetRow = Schema.Struct({ tier: WifiTier, home: Schema.Int, out: Schema.Int, repair: Schema.Int, lost: Schema.Int })
export type FleetRow = typeof FleetRow.Type

export const OperationsSummary = Schema.Struct({
  today: IsoDate,
  days: Schema.Array(OperationsDay),
  fleet: Schema.Array(FleetRow),
  tasks: Schema.Array(OperationsTask),
})
export type OperationsSummary = typeof OperationsSummary.Type

export interface Job {
  readonly kind: ProductKind
  readonly status: OrderStatus
  readonly method: DeliveryMethod
  readonly pickup?: IsoDate | undefined
  readonly start?: IsoDate | undefined
  readonly end?: IsoDate | undefined
  readonly ordered: IsoDate
}

const notOut: ReadonlyArray<OrderStatus> = ["paid", "preparing", "ready_for_pickup"]

const later = (a: IsoDate, b: IsoDate): IsoDate => (a > b ? a : b)

function leavesOn({ method, pickup, start, ordered }: Job): IsoDate {
  if (!start) return ordered
  const planned = method === "courier" ? addDays(start, -rentalRules.courierLeadDays) : (pickup ?? addDays(start, -rentalRules.pickupLeadDays))
  return later(planned, ordered)
}

export function workFor(job: Job): { readonly work: Work; readonly due: IsoDate } | null {
  const { kind, status, start, end, pickup, ordered } = job
  if (kind === "esim") return status === "issue_failed" ? { work: "esim", due: ordered } : null
  if (kind === "sim" && !notOut.includes(status) && status !== "shipped") return null
  const back = end ? returnDeadline(end) : ordered
  switch (status) {
    case "paid":
      return { work: "prepare", due: leavesOn(job) }
    case "preparing":
      return { work: "hand_over", due: leavesOn(job) }
    case "ready_for_pickup":
      return { work: "hand_over", due: pickup ?? start ?? ordered }
    case "shipped":
      return { work: "hand_over", due: start ? addDays(start, -1) : ordered }
    case "return_in_transit":
      return { work: "receive", due: back }
    case "overdue":
      return { work: "chase", due: back }
    case "received":
    case "damaged_or_lost":
      return { work: "inspect", due: addDays(back, rentalRules.turnaroundDays) }
    default:
      return null
  }
}

const stillOut: ReadonlyArray<OrderStatus> = ["shipped", "with_customer", "active", "return_due", "return_in_transit"]

export function movesOf(job: Job): { readonly out?: IsoDate; readonly back?: IsoDate } {
  if (job.kind !== "wifi" || !job.end) return {}
  const back = returnDeadline(job.end)
  if (notOut.includes(job.status)) return { out: leavesOn(job), back }
  return stillOut.includes(job.status) ? { back } : {}
}
