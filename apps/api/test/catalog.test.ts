import { assert, layer } from "@effect/vitest"
import { type CatalogEntry, type CatalogItem, planIdFor } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { CatalogStore } from "../src/modules/catalog/index.ts"
import { NOW } from "./sample.ts"
import { makeClient, order, start, staff, testServer } from "./server.ts"

const row = (item: CatalogItem, change: Partial<CatalogEntry> = {}): CatalogEntry => ({ item, active: true, position: 0, ...change })

const plan = (price: number) => {
  const body = { kind: "sim" as const, data: "fixed" as const, gb: 5, days: 10, price }
  return row({ kind: "plan", body: { at: "sri-lanka-uji", plan: { id: planIdFor(body, "sri-lanka-uji"), ...body } } })
}

const place = (region: string) => row({ kind: "destination", body: { slug: "sri-lanka-uji", code: "LK", name: "Sri Lanka Uji", region, alias: ["Ceylon"], products: ["sim"] } })

layer(testServer)("katalog", (it) => {
  const buy = (key: string, price: number) => ({
    ...order(key),
    selection: { destination: "sri-lanka-uji", planId: "sim-sri-lanka-uji-fixed-5gb-10d", quantity: 1, start },
    expectedTotal: price,
  })

  it.effect("kawasan, tujuan, dan paket baru langsung bisa dibeli tanpa menyentuh kode", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const catalog = yield* CatalogStore
      const before = yield* client.catalog.current()
      assert.strictEqual((yield* client.orders.create({ payload: buy("belum", 90_000) }).pipe(Effect.flip))._tag, "PlanNotFound")

      yield* catalog.save(staff.contact, row({ kind: "region", body: { id: "samudra-hindia", name: "Samudra Hindia" } }), true)
      yield* catalog.save(staff.contact, place("samudra-hindia"), true)
      const { version } = yield* catalog.save(staff.contact, plan(90_000), true)
      assert.strictEqual(version, before.version + 3)

      const after = yield* client.catalog.current()
      assert.strictEqual(after.version, version)
      assert.isTrue(after.data.regions.some((r) => r.id === "samudra-hindia"))
      assert.isTrue(after.data.destinations.some((d) => d.slug === "sri-lanka-uji"))

      const { code } = yield* client.orders.create({ payload: buy("baru", 90_000) })
      assert.strictEqual((yield* client.sandbox.pay({ params: { code } })).status, "paid")
      assert.include((yield* client.orders.invoice({ params: { code } })).lines[0]?.text ?? "", "Sri Lanka Uji")
    }))

  it.effect("harga yang berubah menolak total lama, dan pesanan yang sudah ada tidak ikut berubah", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const catalog = yield* CatalogStore
      const old = yield* client.orders.create({ payload: buy("harga-lama", 90_000) })
      yield* catalog.save(staff.contact, plan(120_000), false)

      const refused = yield* client.orders.create({ payload: buy("harga-basi", 90_000) }).pipe(Effect.flip)
      assert.deepInclude(refused, { _tag: "PriceChanged", total: 120_000 })
      assert.strictEqual((yield* client.orders.create({ payload: buy("harga-baru", 120_000) })).quote.total, 120_000)
      assert.strictEqual((yield* client.orders.get({ params: { code: old.code } })).quote.total, 90_000)

      yield* catalog.save(staff.contact, { ...plan(120_000), active: false }, false)
      assert.strictEqual((yield* client.orders.create({ payload: buy("sembunyi", 120_000) }).pipe(Effect.flip))._tag, "PlanNotFound")
      assert.strictEqual((yield* client.sandbox.pay({ params: { code: old.code } })).status, "paid")
      yield* catalog.save(staff.contact, plan(120_000), false)
      assert.strictEqual((yield* client.orders.create({ payload: buy("tampil-lagi", 120_000) })).status, "awaiting_payment")
    }))

  it.effect("perubahan yang merusak toko ditolak seluruhnya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const catalog = yield* CatalogStore
      const before = yield* catalog.current
      const reasonOf = (entry: CatalogEntry, isNew: boolean) => Effect.map(Effect.flip(catalog.save(staff.contact, entry, isNew)), (e) => e.reason)
      assert.include(yield* reasonOf(place("atlantis"), false), "Kawasan")
      assert.include(yield* reasonOf(plan(0), false), "lebih dari nol")
      assert.include(yield* reasonOf(plan(120_000), true), "sudah ada")
      assert.include(yield* reasonOf(row({ kind: "coupon", body: { code: "TIDAKADA", percent: 5, maxDiscount: {} } }), false), "tidak ditemukan")
      assert.deepStrictEqual(yield* catalog.current, before)
    }))

  it.effect("dua staf menyimpan bersamaan: keduanya tersimpan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const catalog = yield* CatalogStore
      const { version } = yield* catalog.current
      const coupon = (code: string) => row({ kind: "coupon", body: { code, percent: 5, maxDiscount: { sim: 10_000 } } })
      const saved = yield* Effect.all(["SATU", "DUA", "TIGA"].map((code) => catalog.save(staff.contact, coupon(code), true)), { concurrency: "unbounded" })
      assert.deepStrictEqual(saved.map((c) => c.version).sort((a, b) => a - b), [version + 1, version + 2, version + 3])
      const { data } = yield* catalog.current
      assert.includeMembers(data.coupons.map((c) => c.code), ["SATU", "DUA", "TIGA"])
    }))

  it.effect("perubahan dari server lain ikut terbaca", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const sql = yield* Database
      yield* sql`update catalog_items set body = jsonb_set(body, '{plan,price}', '150000') where kind = 'plan' and id = 'sim-sri-lanka-uji-fixed-5gb-10d'`
      yield* sql`update catalog_version set version = version + 1`
      assert.strictEqual((yield* client.pricing.quote({ payload: buy("lain", 0).selection })).quote.total, 150_000)
    }))

  it.effect("acara menyala dan padam sendiri menurut tanggalnya, bersama kupon dan bannernya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const catalog = yield* CatalogStore
      const event = { id: "uji-imlek", name: "Promo Imlek", text: "Mudik ke Asia Timur lebih hemat.", from: "2027-02-01", until: "2027-02-10", photo: "/kampanye/lempar.webp", focus: "50% 50%", destinations: ["japan"], inMenu: true, inBar: false }
      const banner = (yield* catalog.current).data.banners[0]!
      yield* catalog.save(staff.contact, row({ kind: "campaign", body: event }), true)
      yield* catalog.save(staff.contact, row({ kind: "coupon", body: { code: "IMLEK", percent: 10, maxDiscount: { sim: 20_000 }, campaign: event.id } }), true)
      yield* catalog.save(staff.contact, row({ kind: "banner", body: { ...banner, id: "uji-imlek", campaign: event.id } }), true)
      const seen = Effect.map(client.catalog.current(), ({ version, data }) => ({
        version,
        event: data.campaigns.some((c) => c.id === event.id),
        coupon: data.coupons.some((c) => c.code === "IMLEK"),
        banner: data.banners.some((b) => b.id === event.id),
      }))
      const on = (day: string) => Effect.andThen(TestClock.setTime(Date.parse(`${day}T00:30:00+07:00`)), seen)

      const before = yield* on("2027-01-31")
      assert.deepInclude(before, { event: false, coupon: false, banner: false })
      const during = yield* on("2027-02-01")
      assert.deepInclude(during, { event: true, coupon: true, banner: true })
      assert.isAbove(during.version, before.version)
      assert.strictEqual((yield* on("2027-02-01")).version, during.version)
      assert.deepInclude(yield* on("2027-02-10"), { event: true, coupon: true, banner: true })
      assert.deepInclude(yield* on("2027-02-11"), { event: false, coupon: false, banner: false })

      yield* TestClock.setTime(Date.parse("2027-02-05T03:00:00Z"))
      yield* catalog.save(staff.contact, row({ kind: "campaign", body: event }, { active: false }), false)
      assert.deepInclude(yield* seen, { event: false, coupon: false, banner: false })
      const wrong = Effect.map(Effect.flip(catalog.save(staff.contact, row({ kind: "campaign", body: { ...event, until: "2027-01-01" } }), false)), (e) => e.reason)
      assert.include(yield* wrong, "selesai sebelum mulai")
    }))

  it.effect("hanya staf yang boleh membaca dan mengubahnya dari CMS", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      assert.strictEqual((yield* client.staff.catalog().pipe(Effect.flip))._tag, "NotStaff")
      assert.strictEqual((yield* client.staff.saveCatalog({ payload: { entry: plan(1_000), isNew: false } }).pipe(Effect.flip))._tag, "NotStaff")
    }))
})
