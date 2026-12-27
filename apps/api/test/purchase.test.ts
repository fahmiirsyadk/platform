import { assert, layer } from "@effect/vitest"
import type { CreateOrder } from "@rent/api-contract"
import { seed } from "@rent/catalog/seed"
import { type DataPlan, type Offering, type Plan, type ProductKind, addDays, happyPath, maxPeople, rentalDays } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Pricing } from "../src/modules/pricing/index.ts"
import { NOW } from "./sample.ts"
import { account, end, makeClient, order, start, testServer } from "./server.ts"

const pageOf = ({ at, plan }: Offering): string =>
  at ?? seed.areas.find((a) => a.kind === plan.kind && a.id === plan.area)!.slugs.find((slug) => slug !== plan.area && seed.plans.some((p) => p.at === slug && p.plan.kind === plan.kind)) ?? "tidak ada halamannya"

const find = (kind: ProductKind, wanted: (plan: Plan, at: string | undefined) => boolean): Offering => {
  const found = seed.plans.find(({ at, plan }) => plan.kind === kind && wanted(plan, at))
  if (!found) throw new Error("Paketnya tidak ada di katalog")
  return found
}
const data = (wanted: (plan: DataPlan, at: string | undefined) => boolean) => (plan: Plan, at: string | undefined) => plan.kind !== "wifi" && wanted(plan, at)

const expected = (plan: Plan, quantity: number) => {
  const charge = (plan.kind === "wifi" ? plan.pricePerDay * 5 : plan.price) * quantity
  const deposit = plan.kind === "wifi" ? plan.deposit * quantity : 0
  return { charge, deposit, total: charge + deposit }
}

const buy = (key: string, offering: Offering, quantity: number): CreateOrder => {
  const { plan } = offering
  const wifi = plan.kind === "wifi"
  return {
    ...order(key),
    selection: { destination: pageOf(offering), planId: plan.id, quantity, ...(plan.kind === "esim" ? {} : { start }), ...(wifi ? { end } : {}) },
    delivery: plan.kind === "esim" ? { method: "email" } : { method: "booth", boothId: "cgk-t3", date: addDays(start, -1) },
    refund: wifi ? account : undefined,
    expectedTotal: expected(plan, quantity).total,
  }
}

const cases: ReadonlyArray<{ readonly name: string; readonly offering: Offering; readonly quantity?: number }> = [
  { name: "WiFi Savvy", offering: find("wifi", (p, at) => p.tier === "savvy" && at === "south-korea") },
  { name: "WiFi Plus, dua modem", offering: find("wifi", (p, at) => p.tier === "plus" && at === "japan"), quantity: 2 },
  { name: "WiFi Ultra 5G", offering: find("wifi", (p, at) => p.tier === "ultra" && at === "singapore") },
  { name: "WiFi Eropa", offering: find("wifi", (_, at) => at === "europe") },
  { name: "WiFi 16 negara Asia", offering: find("wifi", (p) => p.area === "asia") },
  { name: "eSIM GO, kuota per hari", offering: find("esim", data((p) => p.tier === "go" && p.data === "daily")) },
  { name: "eSIM MAX", offering: find("esim", data((p) => p.tier === "max")) },
  { name: "eSIM ULTRA operator lokal", offering: find("esim", data((p) => p.tier === "ultra" && p.operator !== undefined)) },
  { name: "eSIM satu kuota", offering: find("esim", data((p) => p.data === "fixed")) },
  { name: "eSIM tanpa batas", offering: find("esim", data((p) => p.data === "unlimited")) },
  { name: "eSIM untuk rombongan terbesar", offering: find("esim", data((p) => p.tier === "ultra" && p.data === "unlimited")), quantity: maxPeople },
  { name: "eSIM multinegara", offering: find("esim", data((p) => p.area !== undefined)) },
  { name: "SIM Card, tiga kartu", offering: find("sim", (_, at) => at === "japan"), quantity: 3 },
  { name: "SIM Card untuk rombongan terbesar", offering: find("sim", (_, at) => at === "japan"), quantity: maxPeople },
  { name: "SIM Card multinegara", offering: find("sim", data((p) => p.area !== undefined)) },
]

layer(testServer)("pembelian", (it) => {
  for (const { name, offering, quantity = 1 } of cases)
    it.effect(`${name}: dihitung, dipesan, dibayar, sampai selesai`, () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(NOW)
        const client = yield* makeClient
        const payload = buy(name, offering, quantity)
        const { plan } = offering
        const price = expected(plan, quantity)

        const { quote } = yield* client.pricing.quote({ payload: payload.selection })
        assert.deepInclude(quote, price)
        const placed = yield* client.orders.create({ payload })
        assert.deepInclude(placed, { status: "awaiting_payment", plan })
        assert.deepInclude(placed.quote, price)

        const paid = yield* client.sandbox.pay({ params: { code: placed.code } })
        const path = happyPath(plan.kind, payload.delivery.method)
        assert.strictEqual(paid.status, plan.kind === "esim" ? "issued" : "paid")

        const invoice = yield* client.orders.invoice({ params: { code: placed.code } })
        assert.deepInclude(invoice, price)
        assert.strictEqual(invoice.lines.reduce((sum, line) => sum + line.amount, 0), price.charge)

        for (let at = path.indexOf(paid.status); at < path.length - 1; at++) {
          const next = yield* client.sandbox.advance({ params: { code: placed.code } })
          assert.strictEqual(next.status, path[at + 1])
        }
        const done = yield* client.orders.get({ params: { code: placed.code } })
        assert.strictEqual(done.status, path.at(-1))
        assert.strictEqual(done.refunds.reduce((sum, r) => sum + r.amount, 0), price.deposit)
      }))

  it.effect("setiap paket di katalog punya harga yang benar", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const pricing = yield* Pricing
      assert.strictEqual(rentalDays(start, end), 5)
      const wrong = yield* Effect.filter(
        seed.plans,
        (offering) => {
          const { plan } = offering
          return pricing.price(buy(plan.id, offering, 1).selection).pipe(Effect.map(({ quote }) => quote.total !== expected(plan, 1).total), Effect.catch(() => Effect.succeed(true)))
        },
        { concurrency: 8 },
      )
      assert.deepStrictEqual(wrong.map(({ plan }) => plan.id), [])
    }))
})
