import { publishCatalog } from "@rent/catalog"
import { seed } from "@rent/catalog/seed"
import { type Delivery, type Language, type Order, type OrderStatus, type ProductKind, catalogEntries, happyPath, onSale } from "@rent/domain"
import { createTranslator } from "next-intl"
import { beforeAll, describe, expect, it } from "vitest"
import { orderWords } from "../src/features/order/copy.ts"
import { journeyWords } from "../src/features/order/journey.ts"
import { localFor } from "../src/i18n/local.ts"
import { messages } from "../src/i18n/messages.ts"

const today = "2026-12-27"

const wordsIn = (language: Language) => {
  const local = localFor(language)
  const { statusTitle } = orderWords(createTranslator({ locale: language, messages: messages[language], namespace: "words.order" }), local)
  const { journeyOf, headlineOf } = journeyWords(createTranslator({ locale: language, messages: messages[language], namespace: "words.journey" }), local)
  return { journeyOf, headlineOf: (order: Order, day: string) => headlineOf(order, day, statusTitle) }
}

const { journeyOf, headlineOf } = wordsIn("id")
const home = { kind: "rumah", name: "Rina", phone: "", province: "DKI Jakarta", city: "Jakarta Selatan", district: "Kebayoran Baru", village: "Gunung", postal: "12120", street: "", note: "" } as const
const courier: Delivery = { method: "courier", address: home }

const sample = (kind: ProductKind, status: OrderStatus, more: { readonly start?: string; readonly end?: string; readonly delivery?: Delivery; readonly history?: ReadonlyArray<OrderStatus> } = {}): Order => {
  const { start = "2027-01-05", end = "2027-01-11", delivery = kind === "esim" ? { method: "email" } : courier, history = [status] } = more
  return {
    status,
    delivery,
    plan: { kind },
    selection: { destination: "japan", ...(kind === "esim" ? {} : { start }), ...(kind === "wifi" ? { end } : {}) },
    events: history.map((one, i) => ({ status: one, at: Date.parse("2026-12-20T03:00:00Z") + i * 86_400_000 })),
  } as unknown as Order
}

beforeAll(() => publishCatalog({ version: 1, data: onSale(catalogEntries(seed), today) }))

describe("rute pesanan", () => {
  it("selalu maju mengikuti urutan status, untuk setiap produk dan cara terima", () => {
    const ways: ReadonlyArray<readonly [ProductKind, Delivery]> = [
      ["wifi", courier],
      ["wifi", { method: "booth", boothId: "cgk-t3" }],
      ["wifi", { method: "office" }],
      ["sim", courier],
      ["sim", { method: "booth", boothId: "cgk-t3" }],
      ["esim", { method: "email" }],
    ]
    for (const [kind, delivery] of ways) {
      const spots = happyPath(kind, delivery.method).map((status) => journeyOf(sample(kind, status, { delivery }), today)!)
      const places = spots.map(({ at }) => at)
      expect(places, `${kind} ${delivery.method}`).toEqual(places.toSorted((a, b) => a - b))
      for (const { at, stops } of spots) expect(at).toBeLessThanOrEqual(stops.length - 1)
    }
  })

  it("tidak menggambar rute untuk pesanan yang belum dibayar, batal, atau habis waktunya", () => {
    for (const status of ["awaiting_payment", "expired", "cancelled"] as const) expect(journeyOf(sample("wifi", status), today)).toBeUndefined()
  })

  it("menulis tempat dan tanggalnya sendiri", () => {
    const names = (order: Order) => journeyOf(order, today)!.stops.map(({ name, note }) => [name, note])
    expect(names(sample("wifi", "preparing", { history: ["paid", "preparing"] }))).toEqual([["Gudang kami", "Disiapkan 21 Des"], ["Rumahmu", "Sebelum 5 Jan"], ["Jepang", "5–11 Jan"], ["Kembali", "Paling lambat 13 Jan"]])
    expect(names(sample("wifi", "ready_for_pickup", { start: "2026-12-29", end: "2027-01-04", delivery: { method: "booth", boothId: "cgk-t3", date: "2026-12-28" } })).slice(1, 3)).toEqual([["Soekarno-Hatta T3", "Ambil 28 Des"], ["Jepang", "29 Des – 4 Jan"]])
    expect(names(sample("esim", "issued", { history: ["paid", "issued"] }))).toEqual([["Reroute", "Dibayar 20 Des"], ["Emailmu", "Terkirim 21 Des"], ["Jepang", "Nyala saat mendarat"]])
  })

  it("SIM Card yang sudah diterima baru sampai di tujuan pada hari berangkat", () => {
    expect(journeyOf(sample("sim", "closed"), today)!.at).toBe(1)
    expect(journeyOf(sample("sim", "closed", { start: today }), today)!.at).toBe(2)
  })

  it("menghitung hari di judulnya", () => {
    expect(headlineOf(sample("wifi", "shipped"), today)).toEqual({ title: "Modemmu di jalan", script: "berangkat 9 hari lagi" })
    expect(headlineOf(sample("wifi", "with_customer", { start: "2026-12-28" }), today).script).toBe("berangkat besok")
    expect(headlineOf(sample("wifi", "with_customer", { start: today }), today).script).toBe("berangkat hari ini")
    expect(headlineOf(sample("wifi", "shipped", { start: "2026-12-26" }), today).script).toBeUndefined()
    expect(headlineOf(sample("wifi", "active", { end: "2026-12-30" }), today)).toEqual({ title: "Selamat jalan di Jepang", script: "pulang 3 hari lagi" })
    expect(headlineOf(sample("wifi", "return_due", { end: "2026-12-25" }), today).script).toBe("hari ini terakhir")
    expect(headlineOf(sample("wifi", "overdue", { end: "2026-12-23" }), today).script).toBe("telat 2 hari")
  })

  it("berkata hal yang sama dalam bahasa Inggris", () => {
    const english = wordsIn("en")
    const names = english.journeyOf(sample("wifi", "preparing", { history: ["paid", "preparing"] }), today)!.stops.map(({ name, note }) => [name, note])
    expect(names).toMatchInlineSnapshot(`
      [
        [
          "Our warehouse",
          "Prepared 21 Dec",
        ],
        [
          "Your home",
          "Before 5 Jan",
        ],
        [
          "Japan",
          "5–11 Jan",
        ],
        [
          "Return",
          "By 13 Jan",
        ],
      ]
    `)
    expect(english.headlineOf(sample("wifi", "shipped"), today)).toMatchInlineSnapshot(`
      {
        "script": "leaving in 9 days",
        "title": "Your modem is on its way",
      }
    `)
    expect(english.headlineOf(sample("wifi", "with_customer", { start: "2026-12-28" }), today).script).toMatchInlineSnapshot(`"leaving tomorrow"`)
    expect(english.headlineOf(sample("wifi", "overdue", { end: "2026-12-23" }), today).script).toMatchInlineSnapshot(`"2 days late"`)
  })

  it("menandai yang telat di tempat kembalinya", () => {
    expect(journeyOf(sample("wifi", "overdue", { end: "2026-12-23" }), today)!.stops.at(-1)).toMatchObject({ note: "Telat 2 hari", late: true })
  })
})
