import { Area, Banner, Booth, Campaign, type CatalogData, type CatalogEntry, type CatalogItem, type CatalogKind, Coupon, DataPlan, Destination, type Offering, ProductCard, type ProductKind, Question, Region, Shop, WifiPlan, catalogId, planIdFor } from "@rent/domain"
import { formatDate, rupiah } from "@rent/ui"
import type { PhotoFrame } from "@rent/ui/dashboard"
import { problemsIn } from "../../lib/form.ts"
import { kindLabel, planLabel, tierLabel } from "../../lib/labels.ts"

export type Value = string | ReadonlyArray<string>
export type Values = Readonly<Record<string, Value>>

export interface Choice {
  readonly value: string
  readonly label: string
}

export interface FieldSpec {
  readonly path: string
  readonly label: string
  readonly type: "text" | "long" | "number" | "money" | "words" | "pick" | "many" | "check" | "date" | "photo" | "point" | "layout"
  readonly focus?: string
  readonly frames?: ReadonlyArray<PhotoFrame>
  readonly after?: string
  readonly choices?: ReadonlyArray<Choice>
  readonly hint?: string
  readonly decimals?: number
  readonly signed?: boolean
  readonly optional?: boolean | "either"
  readonly fixed?: boolean
}

const read = (value: unknown, path: string): unknown => path.split(".").reduce<unknown>((at, step) => (typeof at === "object" && at !== null ? (at as Record<string, unknown>)[step] : undefined), value)

function put(value: unknown, [step, ...rest]: ReadonlyArray<string>, next: unknown): unknown {
  if (step === undefined) return next
  if (Array.isArray(value) || (value === undefined && /^\d+$/.test(step))) {
    const list = [...((value as ReadonlyArray<unknown>) ?? [])]
    list[Number(step)] = put(list[Number(step)], rest, next)
    return list
  }
  const { [step]: old, ...others } = (value ?? {}) as Record<string, unknown>
  const changed = put(old, rest, next)
  return changed === undefined ? others : { ...(value as object), [step]: changed }
}

const numeric = (text: string) => Number(text.trim().replace(",", "."))

const written = (type: FieldSpec["type"], value: Value): unknown => {
  if (type === "many") return value
  const text = String(value).trim()
  if (type === "point") return text || "50% 50%"
  if (type === "check") return text !== ""
  if (type === "words") return text === "" ? [] : text.split(",").map((word) => word.trim()).filter(Boolean)
  if (text === "") return undefined
  return type === "number" || type === "money" ? numeric(text) : text
}

const shown = (type: FieldSpec["type"], value: unknown): Value => {
  if (type === "many") return (value as ReadonlyArray<string> | undefined) ?? []
  if (type === "check") return value ? "ya" : ""
  if (type === "words") return ((value as ReadonlyArray<string> | undefined) ?? []).join(", ")
  return value === undefined ? "" : String(value)
}

export const valuesOf = (fields: ReadonlyArray<FieldSpec>, body: unknown): Values => Object.fromEntries(fields.map(({ path, type }) => [path, shown(type, read(body, path))]))

const groups = { place: "place.city" } as const

const english = ["en", "place.en", "office.en"] as const

export function bodyOf(kind: CatalogKind, fields: ReadonlyArray<FieldSpec>, values: Values, before: unknown): unknown {
  let body = fields.reduce<unknown>((at, { path, type }) => put(at, path.split("."), written(type, values[path] ?? "")), before ?? {})
  for (const { path } of fields.filter(({ type, focus }) => type === "photo" && focus)) {
    if (read(before, path) === read(body, path)) continue
    const shot = path.split(".").slice(0, -1)
    body = ["cutout", "faces"].reduce((at, key) => put(at, [...shot, key], undefined), body)
  }
  for (const path of english) if (Object.values(read(body, path) ?? { kept: true }).length === 0) body = put(body, path.split("."), undefined)
  for (const [group, lead] of Object.entries(groups)) if (kind === "destination" && read(body, lead) === undefined) body = put(body, [group], undefined)
  if (kind === "plan" && before === undefined) {
    const { at, plan } = body as Offering
    body = { ...(at === undefined ? {} : { at }), plan: { ...plan, id: planIdFor(plan, at) } }
  }
  return body
}

const products: ReadonlyArray<Choice> = (["wifi", "esim", "sim"] as const).map((value) => ({ value, label: kindLabel[value] }))
const same = (...list: ReadonlyArray<string>): ReadonlyArray<Choice> => list.map((value) => ({ value, label: value }))

export const photosIn = (data: CatalogData): ReadonlyArray<string> => [
  ...new Set([
    ...data.campaigns.map(({ photo }) => photo),
    ...data.products.flatMap(({ menu, home }) => [menu.src, home.src]),
    ...data.banners.flatMap(({ left, right }) => [left.src, right.src]),
    ...data.destinations.flatMap(({ photo }) => photo ?? []),
  ]),
]

const shot = (path: string, focus: string, label: string, frames: ReadonlyArray<PhotoFrame>): ReadonlyArray<FieldSpec> => [
  { path, label, type: "photo", focus, frames, hint: "Geser titiknya ke bagian yang harus selalu terlihat" },
  { path: focus, label: `Pusat ${label.toLowerCase()}`, type: "point" },
]

const menuFrames = [{ label: "Menu atas", ratio: 1.16 }] as const
const campaignFrames = [{ label: "Menu atas", ratio: 1.23 }, { label: "Menu HP", ratio: 2.95 }] as const
const homeFrames = [{ label: "Layar lebar", ratio: 0.52 }, { label: "HP", ratio: 1.36 }] as const
const heroFrames = { left: [{ label: "HP", ratio: 0.96 }], right: [{ label: "HP", ratio: 0.74 }] } as const

export const heroRatio = 1440 / 594

export function cutOf(kind: CatalogKind, path: string, src: Value | undefined, before: unknown) {
  const cut = read(before, path) === src && read(before, [...path.split(".").slice(0, -1), "cutout"].join(".")) === true
  return cut ? { contain: true, zoom: kind === "banner" ? 1.35 : 1 } : {}
}

export const focusFor = ({ path, focus = "" }: FieldSpec, src: string, before: unknown): string => String((read(before, path) === src && read(before, focus)) || "50% 50%")

const joins = (data: CatalogData): FieldSpec => ({ path: "campaign", label: "Ikut acara", type: "pick", choices: data.campaigns.map(({ id, name }) => ({ value: id, label: name })), optional: true, hint: "Hanya tampil selama acaranya berjalan" })

const zonesIn = (data: CatalogData): ReadonlyArray<Choice> => same(...[...new Set([...data.destinations.flatMap(({ place }) => place?.zone ?? []), ...Intl.supportedValuesOf("timeZone")])].sort())

const code = (path: string, example: string): FieldSpec => ({ path, label: "Kode", type: "text", hint: `Huruf kecil dan tanda hubung, contoh ${example}`, fixed: true })

const placesIn = (data: CatalogData): ReadonlyArray<Choice> => data.destinations.map(({ slug, name }) => ({ value: slug, label: name })).sort((a, b) => a.label.localeCompare(b.label, "id"))

const inEnglish = (path: string, label: string, type: "text" | "long" = "text"): FieldSpec => ({ path, label: `${label}, bahasa Inggris`, type, optional: true })

export function fieldsFor(kind: CatalogKind, data: CatalogData, values: Values = {}): ReadonlyArray<FieldSpec> {
  switch (kind) {
    case "region":
      return [code("id", "asia-timur"), { path: "name", label: "Nama", type: "text" }, inEnglish("en.name", "Nama")]
    case "destination":
      return [
        code("slug", "sri-lanka"),
        { path: "name", label: "Nama", type: "text" },
        inEnglish("en.name", "Nama"),
        { path: "code", label: "Kode negara", type: "text", hint: "Dua huruf besar, untuk benderanya" },
        { path: "region", label: "Kawasan", type: "pick", choices: data.regions.map(({ id, name }) => ({ value: id, label: name })) },
        { path: "alias", label: "Nama lain untuk pencarian", type: "words", optional: true, hint: "Nama Inggris, kota, ejaan lain. Tekan Enter setelah tiap kata" },
        { path: "products", label: "Produk yang tersedia", type: "many", choices: products },
        { path: "popular", label: "Urutan populer", type: "number", optional: true, hint: "Kosongkan kalau tidak ikut" },
        { path: "place.city", label: "Kota acuan", type: "text", optional: true, hint: "Untuk jam lokal dan jaraknya" },
        inEnglish("place.en.city", "Kota acuan"),
        { path: "place.zone", label: "Zona waktu", type: "pick", choices: zonesIn(data), optional: true },
        { path: "place.at.0", label: "Lintang", type: "number", decimals: 4, signed: true, optional: true },
        { path: "place.at.1", label: "Bujur", type: "number", decimals: 4, signed: true, optional: true },
        { path: "photo", label: "Foto latar", type: "photo", optional: true },
      ]
    case "area":
      return [
        { path: "kind", label: "Produk", type: "pick", choices: products, fixed: true },
        code("id", "asia"),
        { path: "name", label: "Nama", type: "text" },
        inEnglish("en.name", "Nama"),
        { path: "count", label: "Jumlah negara", type: "number", hint: "Menurut penyedia, boleh lebih dari daftar di bawah" },
        { path: "slugs", label: "Negara yang tercakup", type: "many", choices: placesIn(data) },
      ]
    case "plan":
      return planFields(data, values)
    case "coupon":
      return [
        { path: "code", label: "Kode kupon", type: "text", hint: "Huruf besar dan angka", fixed: true },
        { path: "percent", label: "Potongan, persen", type: "number" },
        ...products.map(({ value, label }): FieldSpec => ({ path: `maxDiscount.${value}`, label: `Potongan paling besar ${label}`, type: "money", optional: true, hint: "Kosongkan kalau tidak berlaku" })),
        joins(data),
      ]
    case "campaign":
      return [
        code("id", "natal-2026"),
        { path: "name", label: "Nama di menu", type: "text", hint: "Paling banyak 18 huruf, contoh Promo Natal" },
        inEnglish("en.name", "Nama di menu"),
        { path: "text", label: "Kalimat", type: "long", hint: "Paling banyak 90 huruf, tampil di menu dan bilah promo" },
        inEnglish("en.text", "Kalimat", "long"),
        { path: "from", label: "Mulai", type: "date" },
        { path: "until", label: "Hari terakhir", type: "date", after: "from" },
        ...shot("photo", "focus", "Foto", campaignFrames),
        { path: "destinations", label: "Tujuan yang ditawarkan", type: "many", choices: placesIn(data), optional: true },
        { path: "inMenu", label: "Tampil di menu atas dan menu HP", type: "check" },
        { path: "inBar", label: "Tampil di bilah promo kuning", type: "check" },
      ]
    case "product":
      return [
        { path: "kind", label: "Produk", type: "pick", choices: products, fixed: true },
        { path: "pitch", label: "Kalimat di menu", type: "text" },
        inEnglish("en.pitch", "Kalimat di menu"),
        ...shot("menu.src", "menu.focus", "Foto di menu", menuFrames),
        ...shot("home.src", "home.focus", "Foto di beranda", homeFrames),
      ]
    case "booth":
      return [
        code("id", "dps"),
        { path: "name", label: "Nama", type: "text" },
        { path: "short", label: "Nama pendek", type: "text" },
        { path: "place", label: "Tempat", type: "text" },
        { path: "hours", label: "Jam buka", type: "text" },
        inEnglish("en.name", "Nama"),
        inEnglish("en.place", "Tempat"),
        inEnglish("en.hours", "Jam buka"),
      ]
    case "banner":
      return [
        code("id", "liburan-sekolah"),
        { path: "name", label: "Nama", type: "text" },
        { path: "kind", label: "Produk", type: "pick", choices: products },
        { path: "destination", label: "Tujuan", type: "pick", choices: placesIn(data), optional: true },
        { path: "title", label: "Judul", type: "text" },
        { path: "script", label: "Tulisan tangan", type: "text" },
        { path: "text", label: "Kalimat", type: "long", hint: "{destinasi} diganti jumlah tujuan" },
        { path: "action", label: "Tulisan tombol", type: "text" },
        inEnglish("en.name", "Nama"),
        inEnglish("en.title", "Judul"),
        inEnglish("en.script", "Tulisan tangan"),
        inEnglish("en.text", "Kalimat", "long"),
        inEnglish("en.action", "Tulisan tombol"),
        { path: "tone", label: "Warna bidang", type: "pick", choices: [{ value: "brand", label: "Biru" }, { value: "sun", label: "Kuning" }, { value: "ink", label: "Hitam" }, { value: "paper", label: "Putih" }] },
        { path: "shape", label: "Goresan", type: "pick", choices: [{ value: "belok", label: "Belok" }, { value: "susur", label: "Susur" }, { value: "putar", label: "Putar" }] },
        ...shot("left.src", "left.focus", "Foto kiri", heroFrames.left),
        ...shot("right.src", "right.focus", "Foto kanan", heroFrames.right),
        { path: "columns", label: "Susunan di layar lebar", type: "layout", hint: "Geser batasnya untuk mengatur lebar tiap bagian" },
        joins(data),
      ]
    case "question":
      return [
        code("id", "esim-pindah-hp"),
        { path: "question", label: "Pertanyaan", type: "text" },
        { path: "answer", label: "Jawaban", type: "long" },
        inEnglish("en.question", "Pertanyaan"),
        inEnglish("en.answer", "Jawaban", "long"),
        { path: "topics", label: "Tampil di halaman tujuan untuk", type: "many", choices: products, optional: true },
        { path: "home", label: "Tampil juga di beranda", type: "check" },
      ]
    case "shop":
      return [
        { path: "office.name", label: "Kantor", type: "text" },
        { path: "office.address", label: "Alamat", type: "text" },
        { path: "office.hours", label: "Jam buka", type: "text" },
        inEnglish("office.en.name", "Kantor"),
        inEnglish("office.en.hours", "Jam buka"),
        { path: "whatsapp", label: "Tautan WhatsApp konsultan", type: "text" },
        { path: "maps", label: "Tautan peta kantor", type: "text" },
        { path: "courierWorkingDays", label: "Lama kirim kurir, hari kerja", type: "number" },
      ]
  }
}

function planFields(data: CatalogData, values: Values): ReadonlyArray<FieldSpec> {
  const kind = values["plan.kind"]
  const start: ReadonlyArray<FieldSpec> = [{ path: "plan.kind", label: "Produk", type: "pick", choices: products, fixed: true }]
  if (!kind) return start
  const areas = data.areas.filter((area) => area.kind === kind).map(({ id, name, count }) => ({ value: id, label: `${name} (${count} negara)` }))
  const where: ReadonlyArray<FieldSpec> = [
    ...(values["plan.area"] ? [] : [{ path: "at", label: "Tujuan", type: "pick", choices: placesIn(data), optional: "either", fixed: true } as const]),
    ...(values.at ? [] : [{ path: "plan.area", label: "Atau cakupan multinegara", type: "pick", choices: areas, optional: "either", fixed: true } as const]),
  ]
  if (kind === "wifi")
    return [
      ...start,
      ...where,
      { path: "plan.tier", label: "Jenis", type: "pick", choices: (["savvy", "plus", "ultra"] as const).map((value) => ({ value, label: tierLabel[value] })), fixed: true },
      { path: "plan.pricePerDay", label: "Harga per hari", type: "money" },
      { path: "plan.deposit", label: "Deposit", type: "money" },
      { path: "plan.maxDevices", label: "Perangkat paling banyak", type: "number" },
      { path: "plan.dailyMb", label: "Kuota ngebut per hari, MB", type: "number", optional: true, hint: "Kosongkan kalau sama dengan jenisnya" },
    ]
  const unlimited = values["plan.data"] === "unlimited"
  return [
    ...start,
    ...where,
    { path: "plan.tier", label: "Tingkat", type: "pick", choices: ["go", "max", "ultra"].map((value) => ({ value, label: value.toUpperCase() })), optional: true, fixed: true },
    { path: "plan.data", label: "Kuota", type: "pick", choices: [{ value: "daily", label: "Per hari, lalu melambat" }, { value: "fixed", label: "Satu kuota sampai habis" }, { value: "unlimited", label: "Tanpa batas" }], fixed: true },
    { path: "plan.gb", label: "GB", type: "number", decimals: 2, fixed: true, hint: unlimited ? "Tulis 0 untuk tanpa batas" : "Contoh 1 atau 0,5" },
    { path: "plan.days", label: "Lama, hari", type: "number", fixed: true },
    { path: "plan.price", label: "Harga", type: "money" },
    { path: "plan.operator", label: "Operator lokal", type: "text", optional: true, hint: "Untuk eSIM ULTRA", fixed: true },
    { path: "plan.speedAfter", label: "Kecepatan setelahnya", type: "text", optional: true, hint: "Contoh 10 Mbps", fixed: true },
    { path: "plan.tiktok", label: "TikTok", type: "pick", choices: [{ value: "none", label: "Tidak bisa" }, { value: "ios", label: "Hanya iPhone" }, { value: "ios17", label: "iPhone sampai iOS 17" }], optional: true, hint: "Kosongkan kalau bisa di semua HP" },
    { path: "plan.hotspotGb", label: "Batas hotspot, GB", type: "number", decimals: 2, optional: true },
  ]
}

const wide = ({ type, focus }: FieldSpec) => type === "long" || type === "words" || type === "many" || type === "check" || type === "layout" || focus !== undefined

export function fullWidth(fields: ReadonlyArray<FieldSpec>): ReadonlySet<string> {
  const full = new Set(fields.filter(wide).map(({ path }) => path))
  let alone: string | undefined
  for (const field of [...fields, undefined]) {
    const pairs = field !== undefined && !wide(field)
    if (alone !== undefined && !pairs) {
      full.add(alone)
      alone = undefined
    }
    if (pairs) alone = alone === undefined ? field.path : undefined
  }
  return full
}

const schemas = {
  region: Region,
  destination: Destination,
  area: Area,
  coupon: Coupon,
  booth: Booth,
  banner: Banner,
  question: Question,
  product: ProductCard,
  campaign: Campaign,
  shop: Shop,
} as const

export function problemsOf(kind: CatalogKind, fields: ReadonlyArray<FieldSpec>, values: Values, body: unknown): Record<string, string> {
  const found: Record<string, string> = {}
  for (const { path, label, type, optional, fixed } of fields) {
    if (type === "point") continue
    const value = values[path] ?? ""
    if (value.length === 0) {
      if (!optional && type !== "check") found[path] = type === "pick" ? "Pilih satu" : type === "photo" ? "Fotonya belum ada" : type === "many" ? "Pilih paling sedikit satu" : "Belum diisi"
    } else if ((type === "number" || type === "money") && !Number.isFinite(numeric(String(value)))) found[path] = "Tulis angkanya saja"
    else if (fixed && label === "Kode" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(value))) found[path] = "Huruf kecil, angka, dan tanda hubung saja"
  }
  if (kind === "plan" && values["plan.kind"] && !values.at && !values["plan.area"]) found.at = "Pilih tujuan atau cakupannya"
  if (kind === "campaign" && values.from && values.until && String(values.until) < String(values.from)) found.until = "Harus sama atau setelah hari mulainya"
  if (Object.keys(found).length > 0) return found
  if (kind === "plan") {
    const { plan } = body as Offering
    return prefixed("plan.", problemsIn(plan.kind === "wifi" ? WifiPlan : DataPlan, plan as object), fields)
  }
  return prefixed("", problemsIn(schemas[kind], body as object), fields)
}

const prefixed = (prefix: string, problems: Readonly<Record<string, string>>, fields: ReadonlyArray<FieldSpec>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(problems).flatMap(([key, message]) => {
      if (Object.keys(problems).some((other) => other.startsWith(`${key}.`))) return []
      const field = fields.find(({ path }) => path === `${prefix}${key}` || path.startsWith(`${prefix}${key}.`))
      return field ? [[field.path, message]] : []
    }),
  )

export const kinds: ReadonlyArray<{ readonly kind: CatalogKind; readonly title: string; readonly one: string }> = [
  { kind: "plan", title: "Paket", one: "paket" },
  { kind: "campaign", title: "Acara", one: "acara" },
  { kind: "product", title: "Produk", one: "produk" },
  { kind: "destination", title: "Tujuan", one: "tujuan" },
  { kind: "region", title: "Kawasan", one: "kawasan" },
  { kind: "area", title: "Multinegara", one: "cakupan" },
  { kind: "coupon", title: "Kupon", one: "kupon" },
  { kind: "booth", title: "Booth", one: "booth" },
  { kind: "banner", title: "Beranda", one: "banner" },
  { kind: "question", title: "Tanya jawab", one: "pertanyaan" },
  { kind: "shop", title: "Platform", one: "data platform" },
]

export const ordered: ReadonlyArray<CatalogKind> = ["campaign", "region", "coupon", "booth", "banner", "question"]

export const fixedKinds: ReadonlyArray<CatalogKind> = ["product", "shop"]

export function nameOf(item: CatalogItem): string {
  switch (item.kind) {
    case "plan":
      return planLabel(item.body.plan)
    case "coupon":
      return item.body.code
    case "question":
      return item.body.question
    case "shop":
      return item.body.office.name
    case "product":
      return kindLabel[item.body.kind]
    default:
      return item.body.name
  }
}

export function describe(item: CatalogItem, data: CatalogData): { readonly name: string; readonly detail: string; readonly price?: string } {
  const name = nameOf(item)
  const during = (id: string | undefined) => (id === undefined ? "" : `, selama ${data.campaigns.find((c) => c.id === id)?.name ?? id}`)
  switch (item.kind) {
    case "region":
      return { name, detail: `${data.destinations.filter((d) => d.region === item.body.id).length} tujuan` }
    case "destination":
      return { name, detail: `${data.regions.find((r) => r.id === item.body.region)?.name ?? item.body.region}, ${data.plans.filter((p) => p.at === item.body.slug).length} paket` }
    case "area":
      return { name, detail: `${kindLabel[item.body.kind]}, ${item.body.count} negara` }
    case "plan": {
      const { plan } = item.body
      return { name, detail: kindLabel[plan.kind], price: plan.kind === "wifi" ? `${rupiah(plan.pricePerDay)} per hari` : rupiah(plan.price) }
    }
    case "coupon":
      return { name, detail: `${item.body.percent}%, ${products.flatMap(({ value, label }) => { const most = item.body.maxDiscount[value as ProductKind]; return most ? [`${label} sampai ${rupiah(most)}`] : [] }).join(", ")}${during(item.body.campaign)}` }
    case "booth":
      return { name, detail: `${item.body.place}, ${item.body.hours}` }
    case "banner":
      return { name, detail: `${item.body.title} ${item.body.script}${during(item.body.campaign)}` }
    case "question":
      return { name, detail: [...item.body.topics.map((topic) => kindLabel[topic]), ...(item.body.home ? ["Beranda"] : [])].join(", ") || "Belum tampil di mana pun" }
    case "product":
      return { name, detail: item.body.pitch }
    case "campaign":
      return { name, detail: `${formatDate(item.body.from)} sampai ${formatDate(item.body.until)}` }
    case "shop":
      return { name, detail: item.body.office.address }
  }
}

export const entryId = ({ item }: CatalogEntry): string => `${item.kind}/${catalogId(item)}`

export const itemOf = (kind: CatalogKind, body: unknown): CatalogItem => ({ kind, body }) as CatalogItem

