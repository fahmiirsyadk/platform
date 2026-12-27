import { findPlan, nextCoupon, plansFor, recommendedWifi, vouchersFor } from "@rent/catalog"
import {
  type DataPlan,
  type Plan,
  type PriceBreakdown,
  type ProductKind,
  type Selection,
  type Voucher,
  type WifiPlan,
  discountOf,
  isIsoDate,
  maxPeople,
  priceOf,
  rentalDays,
} from "@rent/domain"
import type { CouponItem } from "@rent/ui"
import { Atom } from "effect/reactivity"

export type Step = "where" | "when" | "who" | "plan"

export interface PanelProps {
  readonly onAnswered: (step: Step) => void
}

export interface Trip {
  readonly product: ProductKind
  readonly destination: string | null
  readonly start: string | null
  readonly end: string | null
  readonly people: number
  readonly planId: string | null
  readonly coupons: ReadonlyArray<string>
}

const emptyTrip: Trip = {
  product: "wifi",
  destination: null,
  start: null,
  end: null,
  people: 2,
  planId: null,
  coupons: [],
}

export const tripAtom = Atom.keepAlive(Atom.make<Trip>(emptyTrip))

export const stepAtom = Atom.keepAlive(Atom.make<Step | null>(null))

export const stepsFor = (kind: ProductKind): ReadonlyArray<Step> =>
  kind === "esim" ? ["where", "who", "plan"] : ["where", "when", "who", "plan"]

interface Booking {
  readonly plans: ReadonlyArray<Plan>
  readonly plan: Plan | undefined
  readonly units: number
  readonly price: PriceBreakdown | undefined
  readonly perPerson: number | undefined
  readonly missing: Step | undefined
  readonly selection: Selection | undefined
}

export const unitsFor = (plan: Plan, people: number) =>
  plan.kind === "wifi" ? Math.ceil(people / plan.maxDevices) : people

export function bookingOf(trip: Trip): Booking {
  const { product, destination, start, end, people, coupons } = trip
  const plans = destination ? plansFor(destination).filter((p) => p.kind === product) : []
  const chosen = destination && trip.planId ? findPlan(destination, trip.planId) : undefined
  const plan = chosen?.kind === product ? chosen : undefined
  const units = plan ? unitsFor(plan, people) : 0
  const dated = product === "esim" || (start !== null && (product === "sim" || end !== null))
  const vouchers = vouchersFor(coupons, product)
  const price =
    plan && dated
      ? priceOf({ plan, quantity: units, start: start ?? undefined, end: end ?? undefined, deliveryFee: 0, vouchers })
      : undefined
  const missing = !destination ? "where" : !dated ? "when" : !plan ? "plan" : undefined
  const selection =
    destination && plan && price
      ? {
          destination,
          planId: plan.id,
          quantity: units,
          ...(product !== "esim" && start ? { start } : {}),
          ...(product === "wifi" && end ? { end } : {}),
          ...(vouchers.length > 0 ? { vouchers: vouchers.map((v) => v.code) } : {}),
        }
      : undefined
  return { plans, plan, units, price, perPerson: price ? Math.ceil(price.charge / people) : undefined, missing, selection }
}

export function suggestedPlan(plans: ReadonlyArray<Plan>, { start, end, people }: Trip): Plan | undefined {
  const wifi = plans.filter((p): p is WifiPlan => p.kind === "wifi")
  if (wifi.length > 0) return recommendedWifi(wifi, people)
  const data = plans.filter((p): p is DataPlan => p.kind !== "wifi")
  const days = start && end ? rentalDays(start, end) : 7
  const lengths = [...new Set(data.map((p) => p.days))].sort((a, b) => a - b)
  const fit = lengths.find((length) => length >= days) ?? lengths.at(-1)
  const fitting = data.filter((p) => p.days === fit).sort((a, b) => a.price - b.price)
  return fitting.find((p) => p.tier === "max" && p.data === "daily") ?? fitting[0]
}

export function withPlan(trip: Trip): Trip {
  const { plan, plans } = bookingOf(trip)
  return plan ? trip : { ...trip, planId: suggestedPlan(plans, trip)?.id ?? null }
}

export function couponsOf(trip: Trip, rupiah: (amount: number) => string, savingUpTo: (amount: number) => string): { readonly applied: ReadonlyArray<CouponItem>; readonly offer: CouponItem | undefined } {
  const base = bookingOf(trip).price?.lines[0]?.amount
  const item = (voucher: Voucher): CouponItem => ({
    code: voucher.code,
    percent: voucher.percent,
    saving: base ? rupiah(discountOf(base, voucher)) : savingUpTo(voucher.maxDiscount),
  })
  const applied = vouchersFor(trip.coupons, trip.product)
  const next = nextCoupon(applied.map((v) => v.code), trip.product)
  return { applied: applied.map(item), offer: next && item(next) }
}

export const bookingAtom = Atom.make((get) => bookingOf(withPlan(get(tripAtom))))

export function tripQuery(trip: Trip): string {
  const params = new URLSearchParams({ produk: trip.product })
  if (trip.destination) params.set("tujuan", trip.destination)
  if (trip.start) params.set("mulai", trip.start)
  if (trip.end) params.set("selesai", trip.end)
  params.set("orang", String(trip.people))
  if (trip.planId) params.set("paket", trip.planId)
  if (trip.coupons.length > 0) params.set("kupon", trip.coupons.join(","))
  return `?${params}`
}

export type SearchParams = Record<string, string | ReadonlyArray<string> | undefined>

export function readTrip(params: SearchParams): Trip {
  const one = (key: string) => {
    const value = params[key]
    return typeof value === "string" ? value : undefined
  }
  const date = (key: string) => {
    const value = one(key)
    return value && isIsoDate(value) ? value : null
  }
  const asked = one("produk")
  const product = asked === "esim" || asked === "sim" ? asked : "wifi"
  const codes = (one("kupon") ?? "").split(",").map((code) => (code === "1" ? "HALOREROUTE" : code))
  const people = Number(one("orang") ?? emptyTrip.people)
  return {
    product,
    destination: one("tujuan") ?? null,
    start: date("mulai"),
    end: date("selesai"),
    people: Number.isInteger(people) && people >= 1 && people <= maxPeople ? people : emptyTrip.people,
    planId: one("paket") ?? null,
    coupons: vouchersFor(codes, product).map((voucher) => voucher.code),
  }
}
