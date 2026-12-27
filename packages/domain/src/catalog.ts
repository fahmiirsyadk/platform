import { Schema, Struct } from "effect"
import { IsoDate } from "./date.ts"
import { type DataPlan, Plan, ProductKind, type WifiPlan } from "./product.ts"

const text = (label: string, max: number) =>
  Schema.String.check(Schema.isMinLength(1, { message: `${label} belum diisi` }), Schema.isMaxLength(max, { message: `${label} paling panjang ${max} huruf` }))
const count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0, { message: "Tidak boleh minus" }))
const key = Schema.String.check(Schema.isMinLength(1, { message: "Kodenya belum diisi" }), Schema.isMaxLength(120, { message: "Kodenya terlalu panjang" }))

const english = <F extends Schema.Struct.Fields>(fields: F) => Schema.optional(Schema.Struct(fields).mapFields(Struct.map(Schema.optional)))

export const Region = Schema.Struct({ id: key, name: text("Nama", 60), en: english({ name: text("Nama", 60) }) })
export type Region = typeof Region.Type

const Coverage = Schema.Struct({
  count,
  slugs: Schema.Array(key),
})

export const Destination = Schema.Struct({
  slug: key,
  code: Schema.String.check(Schema.isPattern(/^[A-Z]{2}$/, { message: "Kode negaranya dua huruf besar, contoh JP" })),
  name: text("Nama", 60),
  region: key,
  alias: Schema.Array(Schema.String),
  products: Schema.Array(ProductKind),
  popular: Schema.optional(count),
  place: Schema.optional(Schema.Struct({ city: text("Kota", 60), zone: text("Zona waktu", 60), at: Schema.Tuple([Schema.Number, Schema.Number]), en: english({ city: text("Kota", 60) }) })),
  photo: Schema.optional(Schema.String),
  en: english({ name: text("Nama", 60) }),
  covers: Schema.optional(Schema.Struct({ wifi: Schema.optional(Coverage), esim: Schema.optional(Coverage), sim: Schema.optional(Coverage) })),
})
export type Destination = typeof Destination.Type

export const Area = Schema.Struct({
  id: key,
  kind: ProductKind,
  name: text("Nama", 80),
  count,
  slugs: Schema.Array(key),
  en: english({ name: text("Nama", 80) }),
})
export type Area = typeof Area.Type

export const Offering = Schema.Struct({ at: Schema.optional(key), plan: Plan })
export type Offering = typeof Offering.Type

export const Coupon = Schema.Struct({
  code: Schema.String.check(Schema.isPattern(/^[A-Z0-9]{3,20}$/, { message: "Kodenya 3 sampai 20 huruf besar atau angka" })),
  percent: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100 }, { message: "Potongannya 1 sampai 100 persen" })),
  maxDiscount: Schema.Struct({ wifi: Schema.optional(count), esim: Schema.optional(count), sim: Schema.optional(count) }),
  campaign: Schema.optional(key),
})
export type Coupon = typeof Coupon.Type

export const Booth = Schema.Struct({
  id: key,
  name: text("Nama", 80),
  short: text("Nama pendek", 40),
  place: text("Tempat", 80),
  hours: text("Jam buka", 60),
  en: english({ name: text("Nama", 80), place: text("Tempat", 80), hours: text("Jam buka", 60) }),
})
export type Booth = typeof Booth.Type

const Shot = Schema.Struct({
  src: Schema.String,
  focus: Schema.String,
  cutout: Schema.optional(Schema.Boolean),
})

export const ProductCard = Schema.Struct({
  kind: ProductKind,
  pitch: text("Kalimat", 40),
  menu: Schema.Struct({ ...Shot.fields, faces: Schema.optional(Schema.String) }),
  home: Shot,
  en: english({ pitch: text("Kalimat", 40) }),
})
export type ProductCard = typeof ProductCard.Type

export const Campaign = Schema.Struct({
  id: key,
  name: text("Nama", 18),
  text: text("Kalimat", 90),
  from: IsoDate,
  until: IsoDate,
  photo: Schema.String.check(Schema.isMinLength(1, { message: "Fotonya belum dipilih" })),
  focus: Schema.String,
  destinations: Schema.Array(key),
  inMenu: Schema.Boolean,
  inBar: Schema.Boolean,
  en: english({ name: text("Nama", 18), text: text("Kalimat", 90) }),
})
export type Campaign = typeof Campaign.Type

export type CampaignState = "off" | "waiting" | "running" | "over"

export const campaignState = ({ from, until }: Campaign, active: boolean, today: IsoDate): CampaignState =>
  !active ? "off" : today < from ? "waiting" : today > until ? "over" : "running"

export const Banner = Schema.Struct({
  id: key,
  name: text("Nama", 40),
  kind: ProductKind,
  destination: Schema.optional(key),
  title: text("Judul", 40),
  script: text("Tulisan tangan", 40),
  text: text("Kalimat", 160),
  action: text("Tombol", 30),
  tone: Schema.Literals(["brand", "sun", "ink", "paper"]),
  shape: Schema.Literals(["belok", "susur", "putar"]),
  left: Shot,
  right: Shot,
  columns: Schema.String,
  campaign: Schema.optional(key),
  en: english({ name: text("Nama", 40), title: text("Judul", 40), script: text("Tulisan tangan", 40), text: text("Kalimat", 160), action: text("Tombol", 30) }),
})
export type Banner = typeof Banner.Type

export const Question = Schema.Struct({
  id: key,
  topics: Schema.Array(ProductKind),
  home: Schema.Boolean,
  question: text("Pertanyaan", 160),
  answer: text("Jawaban", 800),
  en: english({ question: text("Pertanyaan", 160), answer: text("Jawaban", 800) }),
})
export type Question = typeof Question.Type

export const Shop = Schema.Struct({
  office: Schema.Struct({
    name: text("Nama kantor", 80),
    address: text("Alamat", 200),
    hours: text("Jam buka", 80),
    en: english({ name: text("Nama kantor", 80), hours: text("Jam buka", 80) }),
  }),
  whatsapp: Schema.String,
  maps: Schema.String,
  courierWorkingDays: count,
})
export type Shop = typeof Shop.Type

export const CatalogData = Schema.Struct({
  regions: Schema.Array(Region),
  destinations: Schema.Array(Destination),
  areas: Schema.Array(Area),
  plans: Schema.Array(Offering),
  coupons: Schema.Array(Coupon),
  booths: Schema.Array(Booth),
  banners: Schema.Array(Banner),
  questions: Schema.Array(Question),
  products: Schema.Array(ProductCard),
  campaigns: Schema.Array(Campaign),
  shop: Shop,
})
export type CatalogData = typeof CatalogData.Type

export const Catalog = Schema.Struct({ version: Schema.Int, data: CatalogData })
export type Catalog = typeof Catalog.Type

export const CatalogItem = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("region"), body: Region }),
  Schema.Struct({ kind: Schema.Literal("destination"), body: Destination }),
  Schema.Struct({ kind: Schema.Literal("area"), body: Area }),
  Schema.Struct({ kind: Schema.Literal("plan"), body: Offering }),
  Schema.Struct({ kind: Schema.Literal("coupon"), body: Coupon }),
  Schema.Struct({ kind: Schema.Literal("booth"), body: Booth }),
  Schema.Struct({ kind: Schema.Literal("banner"), body: Banner }),
  Schema.Struct({ kind: Schema.Literal("question"), body: Question }),
  Schema.Struct({ kind: Schema.Literal("product"), body: ProductCard }),
  Schema.Struct({ kind: Schema.Literal("campaign"), body: Campaign }),
  Schema.Struct({ kind: Schema.Literal("shop"), body: Shop }),
])
export type CatalogItem = typeof CatalogItem.Type
export type CatalogKind = CatalogItem["kind"]

export function catalogId(item: CatalogItem): string {
  switch (item.kind) {
    case "destination":
      return item.body.slug
    case "coupon":
      return item.body.code
    case "plan":
      return item.body.plan.id
    case "area":
      return `${item.body.kind}-${item.body.id}`
    case "product":
      return item.body.kind
    case "shop":
      return "shop"
    default:
      return item.body.id
  }
}

export function planIdFor(plan: Omit<Plan, "id">, at?: string): string {
  const { kind, area } = plan
  const parts = plan.kind === "wifi" ? [(plan as WifiPlan).tier] : dataParts(plan as DataPlan)
  return [kind, ...(area === undefined ? [at] : ["area", area]), ...parts].filter(Boolean).join("-")
}

const joined = (text: string | undefined) => text?.toLowerCase().replaceAll(" ", "")

const dataParts = ({ tier, operator, data, gb, speedAfter, days }: DataPlan) => [tier, joined(operator), data, `${gb}gb`, joined(speedAfter), `${days}d`]

export const CatalogEntry = Schema.Struct({
  item: CatalogItem,
  active: Schema.Boolean,
  position: count,
})
export type CatalogEntry = typeof CatalogEntry.Type

const planProblem = (plan: Plan): string | undefined => {
  if (plan.kind === "wifi") {
    if (plan.pricePerDay <= 0) return "Harganya harus lebih dari nol"
    if (plan.deposit < 0) return "Depositnya tidak boleh minus"
    return plan.maxDevices < 1 ? "Paling sedikit satu perangkat" : undefined
  }
  if (plan.price <= 0) return "Harganya harus lebih dari nol"
  if (plan.days < 1) return "Lamanya paling sedikit satu hari"
  return plan.data !== "unlimited" && plan.gb <= 0 ? "Kuotanya harus lebih dari nol" : undefined
}

export function catalogProblem(entries: ReadonlyArray<CatalogEntry>): string | undefined {
  const { regions, destinations, areas, plans, banners, coupons, campaigns } = gather(entries.map(({ item }) => item))
  const known = new Set(destinations.map((d) => d.slug))
  const region = new Set(regions.map((r) => r.id))
  for (const { name, region: id } of destinations) if (!region.has(id)) return `Kawasan untuk ${name} tidak ada`
  for (const { name, slugs } of areas) {
    if (slugs.length === 0) return `Cakupan ${name} belum punya negara`
    const missing = slugs.find((slug) => !known.has(slug))
    if (missing) return `Cakupan ${name} menyebut tujuan yang tidak ada: ${missing}`
  }
  const covered = new Set(areas.map((a) => `${a.kind}-${a.id}`))
  for (const { at, plan } of plans) {
    if (at !== undefined && plan.area !== undefined) return `Paket ${plan.id} tidak boleh punya tujuan dan cakupan sekaligus`
    if (at === undefined && plan.area === undefined) return `Paket ${plan.id} belum punya tujuan`
    if (at !== undefined && !known.has(at)) return `Paket ${plan.id} dijual di tujuan yang tidak ada: ${at}`
    if (plan.area !== undefined && !covered.has(`${plan.kind}-${plan.area}`)) return `Paket ${plan.id} memakai cakupan yang tidak ada: ${plan.area}`
    const problem = planProblem(plan)
    if (problem) return `${problem} (${plan.id})`
  }
  for (const { name, destination } of banners) if (destination !== undefined && !known.has(destination)) return `Banner ${name} menunjuk tujuan yang tidak ada`
  for (const { name, from, until, destinations: chosen } of campaigns) {
    if (until < from) return `Acara ${name} selesai sebelum mulai`
    const missing = chosen.find((slug) => !known.has(slug))
    if (missing) return `Acara ${name} menyebut tujuan yang tidak ada: ${missing}`
  }
  const planned = new Set(campaigns.map((c) => c.id))
  for (const { campaign } of [...banners, ...coupons]) if (campaign !== undefined && !planned.has(campaign)) return `Acara ${campaign} tidak ada`
  const shown = (kind: CatalogKind) => entries.some(({ item, active }) => active && item.kind === kind)
  if (!shown("shop")) return "Data platform harus ada"
  if (entries.filter(({ item, active }) => active && item.kind === "product").length !== ProductKind.literals.length) return "Ketiga produk harus ada"
  if (!entries.some(({ item, active }) => active && item.kind === "banner" && item.body.campaign === undefined)) return "Beranda butuh paling sedikit satu banner yang tidak ikut acara"
  return shown("booth") ? undefined : "Harus ada paling sedikit satu booth"
}

function gather(items: ReadonlyArray<CatalogItem>): CatalogData {
  const of = <K extends CatalogKind>(kind: K) => items.flatMap((item) => (item.kind === kind ? [item.body as Extract<CatalogItem, { readonly kind: K }>["body"]] : []))
  return {
    regions: of("region"),
    destinations: of("destination"),
    areas: of("area"),
    plans: of("plan"),
    coupons: of("coupon"),
    booths: of("booth"),
    banners: of("banner"),
    questions: of("question"),
    products: of("product"),
    campaigns: of("campaign"),
    shop: of("shop")[0] ?? { office: { name: "", address: "", hours: "" }, whatsapp: "", maps: "", courierWorkingDays: 0 },
  }
}

export function onSale(entries: ReadonlyArray<CatalogEntry>, today?: IsoDate): CatalogData {
  const data = gather(entries.flatMap(({ item, active }) => (active ? [item] : [])))
  const known = new Set(data.destinations.map((d) => d.slug))
  const areas = data.areas.map((area) => ({ ...area, slugs: area.slugs.filter((slug) => known.has(slug)) }))
  const covered = new Set(areas.map((a) => `${a.kind}-${a.id}`))
  const campaigns = data.campaigns.filter((c) => today === undefined || campaignState(c, true, today) === "running")
  const running = new Set(campaigns.map((c) => c.id))
  const joins = ({ campaign }: { readonly campaign?: string | undefined }) => campaign === undefined || running.has(campaign)
  return {
    ...data,
    areas,
    campaigns: campaigns.map((c) => ({ ...c, destinations: c.destinations.filter((slug) => known.has(slug)) })),
    coupons: data.coupons.filter(joins),
    plans: data.plans.filter(({ at, plan }) => (at !== undefined ? known.has(at) : covered.has(`${plan.kind}-${plan.area}`))),
    banners: data.banners.filter((banner) => joins(banner) && (banner.destination === undefined || known.has(banner.destination))),
  }
}

export function catalogEntries({ regions, destinations, areas, plans, coupons, booths, banners, questions, products, campaigns, shop }: CatalogData): ReadonlyArray<CatalogEntry> {
  const rows = <K extends CatalogKind>(kind: K, bodies: ReadonlyArray<Extract<CatalogItem, { readonly kind: K }>["body"]>) =>
    bodies.map((body, position): CatalogEntry => ({ item: { kind, body } as CatalogItem, active: true, position }))
  return [
    ...rows("region", regions),
    ...rows("destination", destinations),
    ...rows("area", areas),
    ...rows("plan", plans),
    ...rows("coupon", coupons),
    ...rows("booth", booths),
    ...rows("banner", banners),
    ...rows("question", questions),
    ...rows("product", products),
    ...rows("campaign", campaigns),
    ...rows("shop", [shop]),
  ]
}
