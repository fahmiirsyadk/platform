import type { ProductKind, WifiPlan } from "@rent/domain"
import { dataPlansFor, wifiPlansFor } from "./plans.ts"

interface TripCost {
  readonly kind: ProductKind
  readonly planId: string
  readonly units: number
  readonly total: number
  readonly each: number
}

interface TripShape {
  readonly slug: string
  readonly people: number
  readonly days: number
  readonly esimReady: boolean
}

const cheapest = (list: ReadonlyArray<Omit<TripCost, "each">>, people: number): TripCost | undefined => {
  const best = list.reduce<Omit<TripCost, "each"> | undefined>((a, b) => (a && a.total <= b.total ? a : b), undefined)
  return best && { ...best, each: Math.ceil(best.total / people) }
}

export function tripCosts({ slug, people, days }: TripShape): ReadonlyArray<TripCost> {
  const wifi = wifiPlansFor(slug).map((plan) => {
    const units = Math.ceil(people / plan.maxDevices)
    return { kind: "wifi" as const, planId: plan.id, units, total: plan.pricePerDay * days * units }
  })
  const data = (kind: "esim" | "sim") =>
    dataPlansFor(slug, kind)
      .filter((plan) => plan.data === "daily" && plan.gb === 1)
      .map((plan) => ({ kind, planId: plan.id, units: people, total: plan.price * Math.ceil(days / plan.days) * people }))
  return [wifi, data("esim"), data("sim")].flatMap((list) => cheapest(list, people) ?? [])
}

export const bestFor = (trip: TripShape): TripCost | undefined =>
  tripCosts(trip)
    .filter(({ kind }) => kind !== "esim" || trip.esimReady)
    .reduce<TripCost | undefined>((a, b) => (a && a.each <= b.each ? a : b), undefined)

const perDay = (plan: WifiPlan, people: number): number => plan.pricePerDay * Math.ceil(people / plan.maxDevices)

export const cheapestWifi = (plans: ReadonlyArray<WifiPlan>, people: number): WifiPlan | undefined =>
  plans.reduce<WifiPlan | undefined>((a, b) => (a && perDay(a, people) <= perDay(b, people) ? a : b), undefined)

export function recommendedWifi(plans: ReadonlyArray<WifiPlan>, people: number): WifiPlan | undefined {
  const plus = plans.find((p) => p.tier === "plus")
  const ultra = plans.find((p) => p.tier === "ultra")
  if (plus && ultra && people > plus.maxDevices && perDay(ultra, people) <= perDay(plus, people)) return ultra
  return plus ?? cheapestWifi(plans, people)
}
