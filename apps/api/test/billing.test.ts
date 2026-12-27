import "./published.ts"
import { assert, layer } from "@effect/vitest"
import { type Order, type Plan } from "@rent/domain"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Billing } from "../src/modules/billing/index.ts"
import { freshDatabase } from "./database.ts"
import { NOW, sampleOrder, saveSample } from "./sample.ts"

const at = (iso: string) => TestClock.setTime(Date.parse(iso))
const place = (code: string, change: Partial<Order> = {}) => {
  const order = sampleOrder({ code, ...change })
  return saveSample(order).pipe(Effect.as(order))
}

const esimPlan: Plan = { id: "esim-japan-go", kind: "esim", tier: "go", data: "fixed", gb: 3, days: 7, price: 150_000 }
const simPlan: Plan = { id: "sim-japan-go", kind: "sim", tier: "go", data: "fixed", gb: 3, days: 7, price: 120_000 }

layer(Billing.layer.pipe(Layer.provideMerge(freshDatabase)))("invoice", (it) => {
  it.effect("nomor pertama dan kedua di bulan yang sama", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const billing = yield* Billing
      yield* place("RR-DEC-A")
      yield* place("RR-DEC-B")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-DEC-A" })), "INV/2026/12/0001")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-DEC-B" })), "INV/2026/12/0002")
    }))

  it.effect("dipanggil dua kali: nomornya sama dan penghitungnya tidak maju", () =>
    Effect.gen(function* () {
      yield* at("2027-02-10T03:00:00Z")
      const billing = yield* Billing
      yield* place("RR-FEB-A")
      yield* place("RR-FEB-B")
      const first = yield* billing.issue(sampleOrder({ code: "RR-FEB-A" }))
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-FEB-A" })), first)
      assert.strictEqual(first, "INV/2027/02/0001")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-FEB-B" })), "INV/2027/02/0002")
    }))

  it.effect("sepuluh pesanan bersamaan mendapat nomor 1 sampai 10 tanpa lubang", () =>
    Effect.gen(function* () {
      yield* at("2027-03-10T03:00:00Z")
      const sql = yield* Database
      const billing = yield* Billing
      const codes = Array.from({ length: 10 }, (_, i) => `RR-MAR-${i}`)
      yield* Effect.all(codes.map((code) => place(code)))
      const numbers = yield* Effect.all(
        codes.map((code) => sql.withTransaction(billing.issue(sampleOrder({ code })))),
        { concurrency: "unbounded" },
      )
      const expected = Array.from({ length: 10 }, (_, i) => `INV/2027/03/${String(i + 1).padStart(4, "0")}`)
      assert.deepStrictEqual([...numbers].sort(), expected)
    }))

  it.effect("transaksi yang gagal setelah issue tidak menghabiskan nomor", () =>
    Effect.gen(function* () {
      yield* at("2027-04-10T03:00:00Z")
      const sql = yield* Database
      const billing = yield* Billing
      yield* place("RR-APR-GAGAL")
      yield* place("RR-APR-LANJUT")
      yield* sql.withTransaction(Effect.gen(function* () {
        yield* billing.issue(sampleOrder({ code: "RR-APR-GAGAL" }))
        return yield* Effect.fail("batal")
      })).pipe(Effect.flip)
      assert.strictEqual(yield* billing.find("RR-APR-GAGAL"), null)
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-APR-LANJUT" })), "INV/2027/04/0001")
    }))

  it.effect("ganti bulan mulai lagi dari 0001", () =>
    Effect.gen(function* () {
      yield* at("2027-05-10T03:00:00Z")
      const billing = yield* Billing
      yield* place("RR-MEI")
      yield* place("RR-JUN")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-MEI" })), "INV/2027/05/0001")
      yield* at("2027-06-01T03:00:00Z")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-JUN" })), "INV/2027/06/0001")
    }))

  it.effect("31 Desember pukul 23.30 UTC sudah Januari di WIB", () =>
    Effect.gen(function* () {
      yield* at("2026-12-31T23:30:00Z")
      const billing = yield* Billing
      yield* place("RR-TAHUN")
      assert.strictEqual(yield* billing.issue(sampleOrder({ code: "RR-TAHUN" })), "INV/2027/01/0001")
    }))

  it.effect("wifi: deposit tidak masuk baris dan charge ditambah deposit sama dengan total", () =>
    Effect.gen(function* () {
      yield* at("2027-07-01T03:00:00Z")
      const billing = yield* Billing
      yield* place("RR-WIFI")
      yield* billing.issue(sampleOrder({ code: "RR-WIFI" }))
      const invoice = yield* billing.find("RR-WIFI")
      assert.isNotNull(invoice)
      assert.deepStrictEqual(invoice?.lines.map((line) => line.text), ["Sewa Pocket WiFi Jepang, 1 unit, 10 sampai 14 Januari 2027 (5 hari)"])
      assert.isFalse(invoice?.lines.some((line) => line.amount === 500_000 || line.amount === 0))
      assert.strictEqual(invoice?.charge, 200_000)
      assert.strictEqual(invoice?.deposit, 500_000)
      assert.strictEqual(invoice?.total, 700_000)
      assert.strictEqual(invoice?.total, (invoice?.charge ?? 0) + (invoice?.deposit ?? 0))
      assert.strictEqual(invoice?.customer.email, "rani@example.com")
      assert.strictEqual(invoice?.paymentMethod, "qris")
    }))

  it.effect("esim: jumlah paket, lama, dan potongan kupon yang disebut", () =>
    Effect.gen(function* () {
      yield* at("2027-07-02T03:00:00Z")
      const billing = yield* Billing
      const esim = yield* place("RR-ESIM", {
        selection: { destination: "japan", planId: esimPlan.id, quantity: 2, vouchers: ["HALOREROUTE", "BARENGAN"] },
        plan: esimPlan,
        delivery: { method: "email" },
        quote: { lines: [{ code: "plan", amount: 300_000 }, { code: "discount", amount: -30_000 }], charge: 270_000, deposit: 0, total: 270_000, days: 7 },
      })
      yield* billing.issue(esim)
      const invoice = yield* billing.find("RR-ESIM")
      assert.deepStrictEqual(invoice?.lines, [
        { code: "plan", text: "eSIM Jepang, 2 paket, 7 hari", amount: 300_000 },
        { code: "discount", text: "Potongan kupon HALOREROUTE dan BARENGAN", amount: -30_000 },
      ])
      assert.strictEqual(invoice?.total, 270_000)
    }))

  it.effect("sim: satu kartu, lama, tanpa ongkir", () =>
    Effect.gen(function* () {
      yield* at("2027-07-03T03:00:00Z")
      const billing = yield* Billing
      const sim = yield* place("RR-SIM", {
        selection: { destination: "japan", planId: simPlan.id, quantity: 1 },
        plan: simPlan,
        delivery: { method: "office" },
        quote: { lines: [{ code: "plan", amount: 120_000 }], charge: 120_000, deposit: 0, total: 120_000, days: 7 },
      })
      yield* billing.issue(sim)
      const invoice = yield* billing.find("RR-SIM")
      assert.deepStrictEqual(invoice?.lines.map((line) => line.text), ["SIM Card Jepang, 1 kartu, 7 hari"])
    }))

  it.effect("pesanan berbahasa Inggris mendapat invoice berbahasa Inggris", () =>
    Effect.gen(function* () {
      yield* at("2027-06-20T03:00:00Z")
      const billing = yield* Billing
      const rental = yield* place("RR-JUN-EN1", { language: "en" })
      yield* billing.issue(rental)
      assert.deepStrictEqual((yield* billing.find("RR-JUN-EN1"))?.lines.map((line) => line.text), ["Pocket WiFi rental for Japan, 1 unit, 10 to 14 January 2027 (5 days)"])
      const esims = yield* place("RR-JUN-EN2", {
        language: "en",
        plan: esimPlan,
        selection: { destination: "germany", planId: "esim-japan-go", quantity: 2, vouchers: ["HALO", "HEMAT"] },
        quote: { lines: [{ code: "plan", amount: 300_000 }, { code: "discount", amount: -30_000 }], charge: 270_000, deposit: 0, total: 270_000, days: 7 },
      })
      yield* billing.issue(esims)
      assert.deepStrictEqual((yield* billing.find("RR-JUN-EN2"))?.lines.map((line) => line.text), ["eSIM for Germany, 2 plans, 7 days", "Coupon discount HALO and HEMAT"])
    }))

  it.effect("nota kredit sekali per sebab, dan nomor tidak habis oleh panggilan ulang", () =>
    Effect.gen(function* () {
      yield* at("2027-08-01T03:00:00Z")
      const billing = yield* Billing
      yield* place("RR-KREDIT")
      yield* billing.issue(sampleOrder({ code: "RR-KREDIT" }))
      yield* billing.credit("RR-KREDIT", "cancelled", 200_000)
      yield* billing.credit("RR-KREDIT", "cancelled", 200_000)
      yield* billing.credit("RR-KREDIT", "late_payment", 0)
      yield* billing.credit("RR-TANPA-INVOICE", "cancelled", 100_000)
      yield* billing.credit("RR-KREDIT", "esim_failed", 50_000)
      const invoice = yield* billing.find("RR-KREDIT")
      assert.deepStrictEqual(invoice?.credits.map((credit) => [credit.number, credit.cause, credit.amount]), [
        ["NK/2027/08/0001", "cancelled", 200_000],
        ["NK/2027/08/0002", "esim_failed", 50_000],
      ])
      assert.strictEqual(yield* billing.find("RR-TANPA-INVOICE"), null)
    }))
})
