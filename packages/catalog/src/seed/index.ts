import { type Area, type CatalogData, type DataPlan, type Destination, type Offering, type ProductKind, type WifiPlan, type WifiTier, planIdFor } from "@rent/domain"
import wifiAreas from "./areas.json" with { type: "json" }
import { banners, campaigns, products, questions } from "./content.ts"
import dataAreas from "./data-areas.json" with { type: "json" }
import { officeInEnglish, said } from "./english.ts"
import places from "./destinations.json" with { type: "json" }
import plans from "./plans.json" with { type: "json" }
import { cities, photos, popular, regionCodes, regions } from "./places.ts"

export { withEnglish } from "./english.ts"

interface RawPlans {
  readonly wifi: ReadonlyArray<{ tier: "savvy" | "plus"; price: number }>
  readonly esim: ReadonlyArray<Omit<DataPlan, "id" | "kind">>
  readonly sim: ReadonlyArray<Omit<DataPlan, "id" | "kind">>
}

type RawDataArea = Omit<Area, "kind"> & {
  readonly kind: "esim" | "sim"
  readonly plans: ReadonlyArray<Omit<DataPlan, "id" | "kind" | "area" | "days" | "price"> & { readonly prices: Readonly<Record<string, number>> }>
}

const deposit: Record<WifiTier, number> = { savvy: 500_000, plus: 500_000, ultra: 750_000 }
const maxDevices: Record<WifiTier, number> = { savvy: 5, plus: 5, ultra: 16 }

const ultraAsia = { price: 150_000, slugs: ["japan", "south-korea", "singapore", "malaysia", "thailand"] }

const wifi = (tier: WifiTier, pricePerDay: number, at: string | undefined, more: Partial<WifiPlan> = {}): WifiPlan => {
  const plan = { kind: "wifi" as const, tier, pricePerDay, deposit: deposit[tier], maxDevices: maxDevices[tier], ...more }
  return { id: planIdFor(plan, at), ...plan }
}

const data = (plan: Omit<DataPlan, "id">, at?: string): DataPlan => ({ id: planIdFor(plan, at), ...plan })

const ownPlans = Object.entries(plans as unknown as Record<string, RawPlans>).flatMap(([slug, raw]): ReadonlyArray<Offering> => {
  return [
    ...raw.wifi.map((p) => wifi(p.tier, p.price, slug)),
    ...(ultraAsia.slugs.includes(slug) ? [wifi("ultra", ultraAsia.price, slug)] : []),
    ...raw.esim.map((plan) => data({ ...plan, kind: "esim" }, slug)),
    ...raw.sim.map((plan) => data({ ...plan, kind: "sim" }, slug)),
  ].map((plan) => ({ at: slug, plan }))
})

const wifiArea = [
  { id: "japan-korea", name: "Jepang dan Korea Selatan", slugs: ["japan", "south-korea"], savvy: 40_000, plus: 75_000 },
  { id: "asia", name: "16 negara Asia", slugs: wifiAreas.asia, savvy: 80_000, plus: 150_000, dailyMb: 600 },
  { id: "worldwide", name: "119 negara", slugs: wifiAreas.worldwide, savvy: 160_000, plus: 230_000, dailyMb: 600 },
]

const areas: ReadonlyArray<Area> = [
  ...wifiArea.map(({ id, name, slugs }) => ({ id, kind: "wifi" as const, name, count: slugs.length, slugs })),
  ...(dataAreas as unknown as ReadonlyArray<RawDataArea>).map(({ id, kind, name, count, slugs }) => ({ id, kind, name, count, slugs })),
]

const areaPlans: ReadonlyArray<Offering> = [
  ...wifiArea.flatMap(({ id, savvy, plus, dailyMb }) => [
    wifi("savvy", savvy, undefined, { area: id, ...(dailyMb ? { dailyMb } : {}) }),
    wifi("plus", plus, undefined, { area: id }),
  ]),
  ...(dataAreas as unknown as ReadonlyArray<RawDataArea>).flatMap((area) =>
    area.plans.flatMap(({ prices, ...plan }) =>
      Object.entries(prices).map(([days, price]) => data({ ...plan, kind: area.kind, area: area.id, days: Number(days), price })),
    ),
  ),
].map((plan) => ({ plan }))

const shared = "AT BE BG CH CY DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK TR"
const europe: Record<ProductKind, ReadonlyArray<string>> = { wifi: `${shared} GB AD CZ FO GG GI JE MC SM`.split(" "), esim: `${shared} GB`.split(" "), sim: shared.split(" ") }

const outside = "Northern Cyprus"

const coverage = (kind: ProductKind) => ({
  count: europe[kind].length,
  slugs: places.filter((d) => europe[kind].includes(d.code) && d.slug !== outside).map((d) => d.slug),
})

const regionOf = new Map(Object.entries(regionCodes).flatMap(([id, codes]) => codes.split(" ").map((code) => [code, id] as const)))

const destinations = places.map((d) => said("destination", d.slug, destinationOf(d)))

function destinationOf(d: (typeof places)[number]): Destination {
  const rank = popular.indexOf(d.slug)
  const place = cities[d.slug]
  const photo = photos[d.slug]
  return {
    ...d,
    products: d.products as ReadonlyArray<ProductKind>,
    region: regionOf.get(d.code) ?? "afrika",
    ...(rank >= 0 ? { popular: rank } : {}),
    ...(place ? { place } : {}),
    ...(photo ? { photo } : {}),
    ...(d.slug === "europe" ? { covers: { wifi: coverage("wifi"), esim: coverage("esim"), sim: coverage("sim") } } : {}),
  }
}

export const seed: CatalogData = {
  regions: regions.map((region) => said("region", region.id, region)),
  destinations,
  areas: areas.map((area) => said("area", `${area.kind}-${area.id}`, area)),
  plans: [...ownPlans, ...areaPlans],
  coupons: [
    { code: "HALOREROUTE", percent: 10, maxDiscount: { wifi: 50_000, esim: 25_000, sim: 25_000 } },
    { code: "BARENGAN", percent: 5, maxDiscount: { wifi: 30_000, esim: 15_000, sim: 15_000 } },
    { code: "MODEMHEMAT", percent: 5, maxDiscount: { wifi: 25_000 } },
    { code: "NATALAN", percent: 12, maxDiscount: { wifi: 60_000, esim: 30_000, sim: 30_000 }, campaign: "natal-2026" },
  ],
  booths: [
    { id: "cgk-t3", name: "Soekarno-Hatta Terminal 3", short: "Soekarno-Hatta T3", place: "Booth Reroute, setelah check-in", hours: "Buka 24 jam" },
    { id: "cgk-t2f", name: "Soekarno-Hatta Terminal 2F", short: "Soekarno-Hatta T2F", place: "Booth Reroute", hours: "Buka 24 jam" },
    { id: "sub", name: "Bandara Juanda, Surabaya", short: "Juanda", place: "Booth Reroute", hours: "Buka 24 jam" },
  ].map((booth) => said("booth", booth.id, booth)),
  banners: banners.map((banner) => said("banner", banner.id, banner)),
  questions: questions.map((question) => said("question", question.id, question)),
  products: products.map((product) => said("product", product.kind, product)),
  campaigns: campaigns.map((campaign) => said("campaign", campaign.id, campaign)),
  shop: {
    office: { name: "Gedung Reroute lantai 2", address: "Jl. Rute Raya No. 8, Jakarta Selatan 12000", hours: "Senin sampai Jumat, 09.00 sampai 17.00", en: officeInEnglish },
    whatsapp: "https://wa.me/620000000000",
    maps: "https://www.google.com/maps/search/?api=1&query=Jakarta+Selatan",
    courierWorkingDays: 4,
  },
}
