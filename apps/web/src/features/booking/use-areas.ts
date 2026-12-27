import { areasFor, findDestination, plansFor, priceFrom } from "@rent/catalog"
import type { DataPlan, Plan, WifiPlan } from "@rent/domain"
import { useTranslations } from "next-intl"
import { type Translate, useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { tierName } from "@/lib/product"
import { size } from "./plan-panel"
import { type Trip, bookingOf, suggestedPlan, tripAtom, withPlan } from "./state"
import { variantKey } from "./variant"

export interface AreaOption {
  readonly id: string
  readonly name: string
  readonly count: number
  readonly slugs: ReadonlyArray<string>
  readonly price: number
  readonly quota: string
  readonly per: string
}

interface Areas {
  readonly areas: ReadonlyArray<AreaOption>
  readonly current: AreaOption | null
  readonly note: string | null
  readonly pick: (id: string | null) => void
}

const cheapest = (list: ReadonlyArray<DataPlan>) => [...list].sort((a, b) => a.price - b.price)[0]

function closest(plans: ReadonlyArray<DataPlan>, current: DataPlan, trip: Trip): DataPlan | undefined {
  const sameDays = plans.filter((p) => p.days === current.days)
  const same = sameDays.filter((p) => variantKey(p) === variantKey(current))
  const suggested = suggestedPlan(plans, trip)
  return same.find((p) => p.tier === current.tier) ?? cheapest(same) ?? cheapest(sameDays) ?? (suggested?.kind === "wifi" ? undefined : suggested)
}

const quotaOf = (p: DataPlan, t: Translate<"booking.areaOption">) => (p.data === "unlimited" ? t("unlimited") : p.data === "daily" ? t("daily", { size: size(p.gb) }) : t("total", { size: size(p.gb) }))

const describe = (plan: Plan, t: Translate<"booking.areaOption">): Pick<AreaOption, "price" | "quota" | "per"> =>
  plan.kind === "wifi" ? { price: plan.pricePerDay, quota: t("tier", { tier: tierName[plan.tier] }), per: t("perDay") } : { price: plan.price, quota: quotaOf(plan, t), per: t("forDays", { days: plan.days }) }

const isWifi = (plan: Plan): plan is WifiPlan => plan.kind === "wifi"
const isData = (plan: Plan): plan is DataPlan => plan.kind !== "wifi"

const matching = (plans: ReadonlyArray<Plan>, current: Plan, trip: Trip): Plan | undefined => {
  if (!isWifi(current)) return closest(plans.filter(isData), current, trip)
  const wifi = plans.filter(isWifi)
  return wifi.find((p) => p.tier === current.tier) ?? wifi.find((p) => p.tier === "plus") ?? wifi[0]
}

export function useAreas(slug: string): Areas {
  const t = useTranslations("booking.areaOption")
  const { say } = useLocal()
  const [stored, setTrip] = useAtom(tripAtom)
  const trip = stored.destination === slug ? stored : { ...stored, destination: slug, planId: null }
  const { plan } = bookingOf(withPlan(trip))
  if (!plan) return { areas: [], current: null, note: null, pick: () => {} }

  const own = plansFor(slug).filter((p) => p.kind === plan.kind)
  const list = areasFor(slug, plan.kind)
  const areas = list.flatMap((area): ReadonlyArray<AreaOption> => {
    const inside = matching(area.plans, plan, trip)
    return inside ? [{ id: area.id, name: say(area).name, count: area.count, slugs: area.slugs, ...describe(inside, t) }] : []
  })
  const current = areas.find((a) => a.id === plan.area) ?? null
  const home = matching(own, plan, trip)
  const destination = findDestination(slug)
  return {
    areas,
    current,
    note: isWifi(plan) && current && home && priceFrom(home) === current.price ? t("sameAs", { name: destination ? say(destination).name : "" }) : null,
    pick: (id) => {
      const next = matching(list.find((a) => a.id === id)?.plans ?? own, plan, trip)
      if (next) setTrip({ ...trip, planId: next.id })
    },
  }
}
