import { assert, layer } from "@effect/vitest"
import type { CreateOrder } from "@rent/api-contract"
import { Effect, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Fulfillment } from "../src/modules/fulfillment/index.ts"
import { Ordering } from "../src/modules/ordering/index.ts"
import { Ledger, SandboxPayments } from "../src/modules/payment/index.ts"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { NOW } from "./sample.ts"
import { Outside, makeClient, moneyAccounted, order, staff, testServer } from "./server.ts"

const ESIM = { id: "esim-japan-go-daily-1gb-1d", price: 19_000 }

layer(testServer)("eSIM", (it) => {
  const esim = (key: string, quantity = 1): CreateOrder => ({ ...order(key), selection: { destination: "japan", planId: ESIM.id, quantity }, delivery: { method: "email" }, refund: undefined, expectedTotal: ESIM.price * quantity })
  const madeFor = (code: string) => Effect.flatMap(Outside, ({ profiles }) => Effect.map(Ref.get(profiles), (all) => all.filter((reference) => reference.startsWith(code)).toSorted()))

  it.effect("jawaban penyedia yang hilang tidak membeli dua profil", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const outside = yield* Outside
      const fulfillment = yield* Fulfillment
      const { code } = yield* client.orders.create({ payload: esim("bisu") })
      yield* Ref.set(outside.esim, "mute")
      assert.strictEqual((yield* client.sandbox.pay({ params: { code } })).status, "paid")
      assert.deepStrictEqual(yield* madeFor(code), [`${code}-1`])
      yield* Ref.set(outside.esim, "ok")
      yield* TestClock.adjust("31 seconds")
      yield* Effect.all([fulfillment.issueDue, fulfillment.issueDue, fulfillment.issueDue], { concurrency: "unbounded" })
      const done = yield* client.orders.get({ params: { code } })
      assert.strictEqual(done.status, "issued")
      assert.deepStrictEqual(done.esims, [`QR ${code}-1`])
      assert.deepStrictEqual(yield* madeFor(code), [`${code}-1`])
    }))

  it.effect("tiga proses menerbitkan bersamaan: tetap satu profil", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const ordering = yield* Ordering
      const fulfillment = yield* Fulfillment
      const { code } = yield* client.orders.create({ payload: esim("rebutan") })
      const [payment] = yield* (yield* Ledger).unpaid(code)
      yield* (yield* SandboxPayments).settle(payment?.transactionId ?? "")
      yield* ordering.settle(code, "now")
      yield* Effect.all([1, 2, 3].map(() => fulfillment.issue(code, "sistem")), { concurrency: "unbounded" })
      assert.strictEqual((yield* client.orders.get({ params: { code } })).status, "issued")
      assert.strictEqual((yield* madeFor(code)).length, 1)
    }))

  it.effect("tiga orang mendapat tiga QR yang berbeda", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const { code } = yield* client.orders.create({ payload: esim("bertiga", 3) })
      const done = yield* client.sandbox.pay({ params: { code } })
      assert.strictEqual(done.status, "issued")
      assert.deepStrictEqual(done.esims, [`QR ${code}-1`, `QR ${code}-2`, `QR ${code}-3`])
      moneyAccounted(done, ESIM.price * 3)
    }))

  it.effect("yang baru terbit sebagian belum dikirim, dan percobaan berikutnya hanya membeli sisanya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const outside = yield* Outside
      const fulfillment = yield* Fulfillment
      const { code } = yield* client.orders.create({ payload: esim("sebagian", 2) })
      yield* Ref.set(outside.esim, "first")
      const half = yield* client.sandbox.pay({ params: { code } })
      assert.strictEqual(half.status, "paid")
      assert.deepStrictEqual(half.esims, [])
      assert.deepStrictEqual(yield* madeFor(code), [`${code}-1`])
      yield* Ref.set(outside.esim, "ok")
      yield* TestClock.adjust("31 seconds")
      yield* fulfillment.issueDue
      const done = yield* client.orders.get({ params: { code } })
      assert.strictEqual(done.status, "issued")
      assert.deepStrictEqual(done.esims, [`QR ${code}-1`, `QR ${code}-2`])
      assert.deepStrictEqual(yield* madeFor(code), [`${code}-1`, `${code}-2`])
    }))

  it.effect("yang sudah terbit sebagian ikut dimatikan saat uangnya kembali", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const outside = yield* Outside
      const fulfillment = yield* Fulfillment
      const desk = yield* StaffDesk
      const { code } = yield* client.orders.create({ payload: esim("separuh", 2) })
      yield* Ref.set(outside.esim, "first")
      yield* client.sandbox.pay({ params: { code } })
      for (let i = 0; i < 2; i++) {
        yield* TestClock.adjust("31 seconds")
        yield* fulfillment.issueDue
      }
      const cancelled = yield* desk.act(staff, code, { action: "cancel", note: "Tidak bisa dilengkapi" })
      yield* Ref.set(outside.esim, "ok")
      assert.strictEqual(cancelled.status, "cancelled")
      assert.deepStrictEqual(yield* madeFor(code), [])
      moneyAccounted(cancelled, ESIM.price * 2)
    }))

  it.effect("pembatalan yang ditolak tidak mematikan eSIM yang sudah dipakai", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const desk = yield* StaffDesk
      const { code } = yield* client.orders.create({ payload: esim("dipakai") })
      yield* client.sandbox.pay({ params: { code } })
      const refused = yield* desk.act(staff, code, { action: "cancel", note: "Salah tekan" }).pipe(Effect.flip)
      assert.strictEqual(refused._tag, "InvalidTransition")
      assert.deepStrictEqual(yield* madeFor(code), [`${code}-1`])
    }))

  it.effect("gagal tiga kali menjadi tugas staf, lalu terbit atau uangnya kembali", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const outside = yield* Outside
      const fulfillment = yield* Fulfillment
      const desk = yield* StaffDesk
      const { code } = yield* client.orders.create({ payload: esim("mati") })
      yield* Ref.set(outside.esim, "down")
      yield* client.sandbox.pay({ params: { code } })
      for (let i = 0; i < 2; i++) {
        yield* TestClock.adjust("31 seconds")
        yield* fulfillment.issueDue
      }
      assert.strictEqual((yield* client.orders.get({ params: { code } })).status, "issue_failed")
      assert.strictEqual((yield* client.orders.cancel({ params: { code } }).pipe(Effect.flip))._tag, "InvalidTransition")
      const cancelled = yield* desk.act(staff, code, { action: "cancel", note: "Penyedia mati" })
      assert.strictEqual(cancelled.status, "cancelled")
      assert.deepStrictEqual(cancelled.esims, [])
      moneyAccounted(cancelled, ESIM.price)
    }))
})
