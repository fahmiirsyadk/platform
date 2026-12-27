import { assert, layer } from "@effect/vitest"
import type { CreateOrder } from "@rent/api-contract"
import { addDays, todayInJakarta } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Ordering } from "../src/modules/ordering/index.ts"
import { NOW } from "./sample.ts"
import { makeClient, order, start, testServer } from "./server.ts"

layer(testServer)("API pesanan", (it) => {
  it.effect("dari bayar sampai deposit kembali", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const created = yield* client.orders.create({ payload: order("a") })
      assert.strictEqual(created.status, "awaiting_payment")

      const same = yield* client.orders.create({ payload: order("a") })
      assert.strictEqual(same.code, created.code)

      const params = { code: created.code }
      const unpaid = yield* client.orders.confirmPayment({ params })
      assert.strictEqual(unpaid.status, "awaiting_payment")

      assert.strictEqual((yield* client.sandbox.pay({ params })).status, "paid")
      for (const status of ["preparing", "ready_for_pickup", "with_customer", "active", "return_due"]) {
        assert.strictEqual((yield* client.sandbox.advance({ params })).status, status)
      }
      const back = yield* client.orders.submitReturn({ params, payload: { receipt: "JM123" } })
      assert.strictEqual(back.status, "return_in_transit")
      assert.strictEqual(back.returnProof?.receipt, "JM123")
      assert.deepStrictEqual(back.deposit, { state: "held", amount: 500_000, fee: 0, charge: 0 })

      yield* client.sandbox.advance({ params })
      const closed = yield* client.sandbox.advance({ params })
      assert.strictEqual(closed.status, "closed")
      assert.strictEqual(closed.deposit?.state, "refunding")
      assert.deepStrictEqual(closed.refunds.map(({ cause, amount, state }) => ({ cause, amount, state })), [{ cause: "deposit", amount: 500_000, state: "ready" }])
      const invoice = yield* client.orders.invoice({ params })
      assert.strictEqual(invoice.number, "INV/2026/12/0001")
      assert.strictEqual(invoice.charge, 200_000)
    }))

  it.effect("beberapa kupon dihitung server, dan yang kembar atau tidak berlaku ditolak", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const base = order("kupon")
      const withCodes = (vouchers: ReadonlyArray<string>, expectedTotal: number): CreateOrder => ({ ...base, selection: { ...base.selection, vouchers }, expectedTotal })
      const twice = yield* client.orders.create({ payload: withCodes(["HALOREROUTE", "haloreroute"], 680_000) }).pipe(Effect.flip)
      assert.strictEqual(twice._tag, "VoucherInvalid")
      const unknown = yield* client.orders.create({ payload: withCodes(["LAINNYA"], 700_000) }).pipe(Effect.flip)
      assert.strictEqual(unknown._tag, "VoucherInvalid")
      const created = yield* client.orders.create({ payload: withCodes(["HALOREROUTE", "BARENGAN", "MODEMHEMAT"], 660_000) })
      assert.strictEqual(created.quote.total, 660_000)
    }))

  it.effect("pesanan mengingat bahasa pemesannya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const english = yield* client.orders.create({ payload: { ...order("inggris"), language: "en" } })
      assert.strictEqual(english.language, "en")
      assert.strictEqual((yield* client.orders.get({ params: { code: english.code } })).language, "en")
      assert.isUndefined((yield* client.orders.create({ payload: order("tanpa bahasa") })).language)
    }))

  it.effect("kartu kredit sedang dimatikan, dan tanggal ambil diperiksa", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      assert.isFalse((yield* client.pricing.methods()).includes("card"))
      const card = yield* client.orders.create({ payload: { ...order("kartu"), paymentMethod: "card", expectedTotal: 200_000 } }).pipe(Effect.flip)
      assert.strictEqual(card._tag, "GatewayUnavailable")

      const missingDate = yield* client.orders.create({ payload: { ...order("tanpa-tanggal"), delivery: { method: "booth", boothId: "cgk-t3" } } }).pipe(Effect.flip)
      assert.strictEqual(missingDate._tag, "DeliveryUnavailable")
      const missingRefund = yield* client.orders.create({ payload: { ...order("tanpa-rekening"), refund: undefined } }).pipe(Effect.flip)
      assert.strictEqual(missingRefund._tag, "RefundAccountRequired")

      const early = { method: "booth", boothId: "cgk-t3", date: addDays(start, -3) } as const
      const refused = yield* client.orders.create({ payload: { ...order("awal"), delivery: early } }).pipe(Effect.flip)
      assert.strictEqual(refused._tag, "DeliveryUnavailable")
      const kept = yield* client.orders.create({ payload: { ...order("pas"), delivery: { ...early, date: addDays(start, -2), time: "05:00" } } })
      assert.strictEqual(kept.delivery.method === "booth" && kept.delivery.date, addDays(start, -2))
      assert.strictEqual(kept.delivery.method === "booth" && kept.delivery.time, "05:00")
      const closed = yield* client.orders.create({ payload: { ...order("malam"), delivery: { method: "office", date: addDays(start, -1), time: "20:00" } } }).pipe(Effect.flip)
      assert.strictEqual(closed._tag, "DeliveryUnavailable")
    }))

  it.effect("menolak total yang tidak cocok dan tanggal yang terlalu dekat", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const changed = yield* client.orders
        .create({ payload: { ...order("b"), expectedTotal: 1 } })
        .pipe(Effect.flip)
      assert.strictEqual(changed._tag, "PriceChanged")
      const soon = addDays(todayInJakarta(NOW), 1)
      const early = yield* client.orders
        .create({ payload: order("c", 1, soon, addDays(soon, 4)) })
        .pipe(Effect.flip)
      assert.strictEqual(early._tag, "InvalidDates")
    }))
})

layer(testServer)("stok", (it) => {
  it.effect("tidak pernah menyewakan unit melebihi armada walau dipesan bersamaan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const attempts = yield* Effect.all(
        Array.from({ length: 20 }, (_, i) => client.orders.create({ payload: order(`s${i}`) }).pipe(Effect.result)),
        { concurrency: "unbounded" },
      )
      const won = attempts.filter((r) => r._tag === "Success")
      assert.strictEqual(won.length, 12)

      yield* TestClock.adjust("61 minutes")
      assert.strictEqual(yield* (yield* Ordering).expireDue, 12)
      for (const result of won) {
        if (result._tag !== "Success") continue
        const expired = yield* client.orders.get({ params: { code: result.success.code } })
        assert.strictEqual(expired.status, "expired")
      }
      const again = yield* client.orders.create({ payload: order("again") })
      assert.strictEqual(again.status, "awaiting_payment")
    }))
})
