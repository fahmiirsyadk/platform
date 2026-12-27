import { type IsoDate, addDays, addWorkingDays, rentalDays } from "./date.ts"
import type { InvalidDates } from "./errors.ts"
import type { DeliveryMethod } from "./lifecycle.ts"
import { type ProductKind, rentalRules } from "./product.ts"

export function dateProblem(
  kind: ProductKind,
  today: IsoDate,
  start: IsoDate | undefined,
  end: IsoDate | undefined,
): InvalidDates["reason"] | undefined {
  if (kind === "esim") return undefined
  if (!start || (kind === "wifi" && !end)) return "missing"
  if (start < addDays(today, rentalRules.leadDays)) return "too_soon"
  if (kind === "sim" || !end) return undefined
  const days = rentalDays(start, end)
  if (days < rentalRules.minDays) return "too_short"
  if (days > rentalRules.maxDays) return "too_long"
  return undefined
}

function courierArrives(today: IsoDate, workingDays: number): IsoDate {
  return addWorkingDays(today, workingDays)
}

export function deliveryOptions(
  kind: ProductKind,
  today: IsoDate,
  start: IsoDate | undefined,
  courierWorkingDays: number,
): ReadonlyArray<DeliveryMethod> {
  if (kind === "esim") return ["email"]
  const courierInTime = !start || courierArrives(today, courierWorkingDays) < start
  return courierInTime ? ["courier", "booth", "office"] : ["booth", "office"]
}

export function holdPeriod(method: DeliveryMethod, start: IsoDate, end: IsoDate): { readonly from: IsoDate; readonly to: IsoDate } {
  const lead = method === "courier" ? rentalRules.courierLeadDays : rentalRules.pickupLeadDays
  return { from: addDays(start, -lead), to: addDays(end, rentalRules.returnGraceDays + rentalRules.turnaroundDays) }
}

export function pickupDates(method: "booth" | "office", start: IsoDate): ReadonlyArray<IsoDate> {
  const dates = [2, 1, 0].map((early) => addDays(start, -early))
  if (method === "booth") return dates
  return dates.filter((date) => ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()))
}

export function pickupTimes(method: "booth" | "office"): ReadonlyArray<string> {
  const [first, last] = method === "booth" ? [0, 23] : [9, 16]
  return Array.from({ length: last - first + 1 }, (_, i) => `${String(first + i).padStart(2, "0")}:00`)
}
