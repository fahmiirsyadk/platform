import type { Area, DataPlan, Plan, ProductKind, WifiPlan } from "@rent/domain"
import { onCatalog } from "./state.ts"

interface CatalogArea extends Area {
  readonly plans: ReadonlyArray<Plan>
}

let own = new Map<string, Array<Plan>>()
let areas: ReadonlyArray<CatalogArea> = []

export let pricedSlugs: ReadonlyArray<string> = []

onCatalog((data) => {
  own = new Map()
  const abroad = new Map<string, Array<Plan>>()
  const add = (map: Map<string, Array<Plan>>, id: string, plan: Plan) => {
    const list = map.get(id)
    if (list) list.push(plan)
    else map.set(id, [plan])
  }
  for (const { at, plan } of data.plans) {
    if (at !== undefined) add(own, at, plan)
    else if (plan.area !== undefined) add(abroad, `${plan.kind}-${plan.area}`, plan)
  }
  pricedSlugs = [...own.keys()]
  areas = data.areas.map((area) => ({ ...area, plans: abroad.get(`${area.kind}-${area.id}`) ?? [] })).filter((area) => area.plans.length > 0)
})

export const plansFor = (slug: string): ReadonlyArray<Plan> => own.get(slug) ?? []

export const wifiPlansFor = (slug: string): ReadonlyArray<WifiPlan> => plansFor(slug).filter((p): p is WifiPlan => p.kind === "wifi")

export const dataPlansFor = (slug: string, kind: "esim" | "sim"): ReadonlyArray<DataPlan> => plansFor(slug).filter((p): p is DataPlan => p.kind === kind)

export const priceFrom = (plan: Plan): number => (plan.kind === "wifi" ? plan.pricePerDay : plan.price)

export const areasFor = (slugs: string | ReadonlyArray<string>, kind: ProductKind): ReadonlyArray<CatalogArea> => {
  const wanted = typeof slugs === "string" ? [slugs] : slugs
  return areas.filter((area) => area.kind === kind && wanted.every((slug) => area.id !== slug && area.slugs.includes(slug))).sort((a, b) => a.count - b.count)
}

export const findArea = (kind: ProductKind, id: string): CatalogArea | undefined => areas.find((area) => area.kind === kind && area.id === id)

export const areaPlansFor = (slug: string, kind: ProductKind): ReadonlyArray<Plan> => areasFor(slug, kind).flatMap((area) => area.plans)

export const findPlan = (slug: string, planId: string): Plan | undefined =>
  plansFor(slug).find((p) => p.id === planId) ?? (["wifi", "esim", "sim"] as const).flatMap((kind) => areaPlansFor(slug, kind)).find((p) => p.id === planId)

export function startingPrice(slug: string, kind: ProductKind): number | undefined {
  const prices = plansFor(slug).filter((p) => p.kind === kind).map(priceFrom)
  return prices.length > 0 ? Math.min(...prices) : undefined
}

export const isBookable = (slug: string, kind: ProductKind) => startingPrice(slug, kind) !== undefined

export const cheapestAnywhere = (kind: ProductKind): number | undefined => {
  const prices = pricedSlugs.flatMap((slug) => startingPrice(slug, kind) ?? [])
  return prices.length > 0 ? Math.min(...prices) : undefined
}
