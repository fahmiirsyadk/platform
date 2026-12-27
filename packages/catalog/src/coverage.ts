import type { Destination, Plan, ProductKind } from "@rent/domain"
import { destinations, findDestination } from "./destinations.ts"
import { areasFor, isBookable, priceFrom, startingPrice } from "./plans.ts"

const hostOf = (slug: string, kind: ProductKind): Destination | undefined =>
  destinations.find((d) => d.covers?.[kind]?.slugs.includes(slug) && isBookable(d.slug, kind))

export const coveredCount = (slug: string, kind: ProductKind): number => findDestination(slug)?.covers?.[kind]?.count ?? 1

interface Offer {
  readonly from: number
  readonly via?: Destination
}

export function offerFor(slug: string, kind: ProductKind): Offer | undefined {
  const own = startingPrice(slug, kind)
  if (own !== undefined) return { from: own }
  const via = hostOf(slug, kind)
  const from = via && startingPrice(via.slug, kind)
  return via && from !== undefined ? { from, via } : undefined
}

const kinds: ReadonlyArray<ProductKind> = ["wifi", "esim", "sim"]

export const hasOffer = (slug: string): boolean => kinds.some((kind) => offerFor(slug, kind) !== undefined)

export const orderableCount = (): number => destinations.filter((d) => hasOffer(d.slug)).length

export interface Cover {
  readonly slug: string
  readonly from: number
  readonly name?: string
  readonly en?: { readonly name?: string | undefined } | undefined
  readonly plans: ReadonlyArray<Plan>
}

export function coverFor(slugs: ReadonlyArray<string>, kind: ProductKind): Cover | undefined {
  const [first] = slugs
  if (!first) return undefined
  if (slugs.length === 1) {
    const offer = offerFor(first, kind)
    return offer && { slug: offer.via?.slug ?? first, from: offer.from, plans: [] }
  }
  const options: Array<Cover> = []
  for (const host of destinations) {
    const covered = host.covers?.[kind]?.slugs
    const from = covered && slugs.every((slug) => slug === host.slug || covered.includes(slug)) ? startingPrice(host.slug, kind) : undefined
    if (from !== undefined) options.push({ slug: host.slug, from, name: host.name, en: host.en, plans: [] })
  }
  for (const area of areasFor(slugs, kind)) {
    const host = slugs.find((slug) => isBookable(slug, kind))
    if (host) options.push({ slug: host, from: Math.min(...area.plans.map(priceFrom)), name: area.name, en: area.en, plans: area.plans })
  }
  return options.sort((a, b) => a.from - b.from)[0]
}
