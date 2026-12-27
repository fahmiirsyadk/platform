import { assert, layer } from "@effect/vitest"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { PaymentGateway } from "../src/modules/payment/index.ts"
import { NOW } from "./sample.ts"
import { makeClient, order, testServer } from "./server.ts"

const headers = { "x-reroute-key": "kunci-uji" }

layer(testServer)("pintu dari luar", (it) => {
  it.effect("n8n mengambil pesan dan melapor dengan kuncinya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const sql = yield* Database
      const { code } = yield* client.orders.create({ payload: order("n8n") })
      const [row] = yield* sql<{ id: string }>`select id from messages where order_code = ${code} and template = 'order_created'`
      const params = { id: row?.id ?? "" }
      const message = yield* client.internal.message({ params, headers })
      assert.strictEqual(message?.to, "rani@example.com")
      yield* client.internal.messageSent({ params, headers })
      assert.isNull(yield* client.internal.message({ params, headers }))
      assert.strictEqual((yield* client.internal.report({ headers })).unitsTotal, 28)
    }))

  it.effect("penjualan hari ini dikurangi pesanan yang batal, dan deposit tidak ikut", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const today = Effect.map(client.internal.report({ headers }), ({ paidOrders, sales }) => ({ paidOrders, sales }))
      const before = yield* today
      for (const key of ["jual-1", "jual-2"]) yield* client.sandbox.pay({ params: { code: (yield* client.orders.create({ payload: order(key) })).code } })
      assert.deepStrictEqual(yield* today, { paidOrders: before.paidOrders + 2, sales: before.sales + 400_000 })
      const { code } = yield* client.orders.create({ payload: order("jual-2") })
      yield* client.orders.cancel({ params: { code } })
      assert.deepStrictEqual(yield* today, { paidOrders: before.paidOrders + 2, sales: before.sales + 200_000 })
    }))

  it.effect("tanpa kunci atau tanpa akun staf, semuanya tertutup", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      const bad = { "x-reroute-key": "salah" }
      const params = { id: "apa-saja" }
      const closed = [
        client.internal.message({ params, headers: bad }),
        client.internal.messageSent({ params, headers: bad }),
        client.internal.messageFailed({ params, headers: bad }),
        client.internal.report({ headers: { "x-reroute-key": "" } }),
        client.internal.financeEntries({ headers: bad, query: { from: "2026-12-01", to: "2026-12-31" } }),
        client.staff.orders({ query: {} }),
        client.staff.order({ params: { code: "RR-X" } }),
        client.staff.act({ params: { code: "RR-X" }, payload: { action: "prepare" } }),
        client.staff.refunds(),
        client.staff.refundSent({ params, payload: { proof: "x" } }),
        client.staff.units(),
        client.staff.addUnit({ payload: { id: "S-999", tier: "savvy" } }),
        client.staff.setUnit({ params, payload: { state: "lost" } }),
        client.staff.report(),
      ]
      for (const [i, call] of closed.entries()) assert.strictEqual((yield* Effect.flip(call as Effect.Effect<unknown, { readonly _tag: string }>))._tag, "NotStaff", `pintu ke-${i}`)
      assert.isNull(yield* client.staff.me())
    }))

  it.effect("toko hanya ditawari cara bayar yang diterima penyedianya", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      assert.deepStrictEqual(yield* client.pricing.methods(), [...(yield* PaymentGateway).methods])
    }))
})
