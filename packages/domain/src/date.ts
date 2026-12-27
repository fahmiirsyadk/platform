import { Schema } from "effect"

export const IsoDate = Schema.String.pipe(
  Schema.check(
    Schema.makeFilter((value) => isIsoDate(value) || "Tanggal harus berbentuk YYYY-MM-DD"),
  ),
)
export type IsoDate = typeof IsoDate.Type

const DAY = 86_400_000

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)
}

export function rentalDays(start: IsoDate, end: IsoDate): number {
  return daysBetween(start, end) + 1
}

export function todayInJakarta(now: number): IsoDate {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}

export function addWorkingDays(date: IsoDate, days: number): IsoDate {
  let current = date
  let left = days
  while (left > 0) {
    current = addDays(current, 1)
    const weekday = new Date(`${current}T00:00:00Z`).getUTCDay()
    if (weekday !== 0 && weekday !== 6) left--
  }
  return current
}
