import { assert, layer } from "@effect/vitest"
import { addDays, todayInJakarta } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Finance } from "../src/modules/finance/index.ts"
import { Ledger } from "../src/modules/payment/index.ts"
import { Rental } from "../src/modules/rental/index.ts"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { NOW } from "./sample.ts"
import { account, makeClient, order, simOrder, staff, testServer } from "./server.ts"

const day = 24 * 60 * 60 * 1000
const today = todayInJakarta(NOW)

layer(testServer)("keuangan", (it) => {
  it.effect("penjualan per hari, pengembalian, deposit, dan periode sebelumnya", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      const finance = yield* Finance
      const buy = Effect.fnUntraced(function* (key: string) {
        const { code } = yield* client.orders.create({ payload: order(key) })
        yield* client.sandbox.pay({ params: { code } })
        return code
      })

      yield* TestClock.setTime(NOW - 8 * day)
      const old = yield* client.orders.create({ payload: order("lama", 1, addDays(today, 10), addDays(today, 14)) })
      yield* client.sandbox.pay({ params: { code: old.code } })

      yield* TestClock.setTime(NOW - day)
      const cancelled = yield* buy("kemarin")
      yield* TestClock.setTime(NOW)
      const kept = yield* buy("hari-ini")
      const sim = yield* client.orders.create({ payload: simOrder("tunggu-rekening") })
      yield* client.sandbox.pay({ params: { code: sim.code } })
      yield* client.orders.cancel({ params: { code: cancelled } })
      yield* client.orders.cancel({ params: { code: sim.code } })

      const week = yield* finance.summary("7")
      assert.lengthOf(week.days, 7)
      assert.deepStrictEqual(week.days.at(-1), { date: today, orders: 2, invoiced: 269_000, credited: 269_000 })
      assert.deepStrictEqual(week.days.at(-2), { date: addDays(today, -1), orders: 1, invoiced: 200_000, credited: 0 })
      assert.isTrue(week.days.slice(0, 5).every((d) => d.orders === 0 && d.invoiced === 0 && d.credited === 0))
      assert.deepStrictEqual(week.before, { orders: 1, sales: 200_000 })
      assert.strictEqual(week.refundsWaiting.amount, 69_000)
      assert.deepStrictEqual(week.refundsReady, { count: 1, amount: 700_000 })
      assert.deepStrictEqual(week.depositsHeld, { count: 2, amount: 1_000_000 })

      yield* client.orders.setRefundAccount({ params: { code: sim.code }, payload: account })
      const ready = yield* finance.summary("7")
      assert.strictEqual(ready.refundsReady.amount, 769_000)
      assert.deepStrictEqual(ready.refundsWaiting, { count: 0, amount: 0 })

      const month = yield* finance.summary("30")
      assert.lengthOf(month.days, 30)
      assert.strictEqual(month.days.reduce((sum, d) => sum + d.invoiced - d.credited, 0), 400_000)
      assert.deepStrictEqual(month.before, { orders: 0, sales: 0 })

      const invoices = yield* finance.invoices("7")
      assert.deepStrictEqual(invoices.map((i) => [i.orderCode, i.charge, i.deposit, i.credited, i.kind, i.customer]), [
        [sim.code, 69_000, 0, 69_000, "sim", "Rani Putri"],
        [kept, 200_000, 500_000, 0, "wifi", "Rani Putri"],
        [cancelled, 200_000, 500_000, 200_000, "wifi", "Rani Putri"],
      ])
      assert.lengthOf(yield* finance.invoices("30"), 4)
    }))

  it.effect("pergantian hari mengikuti Jakarta", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      const finance = yield* Finance
      const start = addDays(today, 40)
      const midnight = new Date(`${addDays(today, 20)}T00:00:00+07:00`).getTime()
      for (const [key, at] of [["sebelum", midnight - 60_000], ["sesudah", midnight + 60_000]] as const) {
        yield* TestClock.setTime(at)
        const { code } = yield* client.orders.create({ payload: order(key, 1, start, addDays(start, 4)) })
        yield* client.sandbox.pay({ params: { code } })
      }
      assert.deepStrictEqual((yield* finance.summary("7")).days.slice(-2).map((d) => [d.date, d.orders]), [
        [addDays(today, 19), 1],
        [addDays(today, 20), 1],
      ])
    }))

  it.effect("rekap: setiap uang masuk, uang keluar, nota kredit, dan potongan deposit muncul sekali di harinya", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      const desk = yield* StaffDesk
      const ledger = yield* Ledger
      const from = addDays(today, 100)
      const at = (days: number) => TestClock.setTime(Date.parse(`${addDays(from, days)}T09:30:00+07:00`))
      const buy = Effect.fnUntraced(function* (key: string) {
        const { code } = yield* client.orders.create({ payload: { ...order(key, 1, addDays(from, 9), addDays(from, 13)), refund: account } })
        const params = { code }
        return { code, params }
      })
      const pay = (params: { readonly code: string }) => client.sandbox.pay({ params })
      const send = Effect.fnUntraced(function* (params: { readonly code: string }) {
        for (const refund of (yield* client.orders.get({ params })).refunds) yield* desk.refundSent(staff, refund.id, "TRF")
      })

      yield* at(0)
      const cancelled = yield* buy("rekap-batal")
      yield* pay(cancelled.params)
      yield* at(1)
      yield* client.orders.cancel({ params: cancelled.params })
      yield* at(2)
      yield* send(cancelled.params)

      yield* at(3)
      const twice = yield* buy("rekap-dobel")
      const second = yield* ledger.bill(twice.code, 700_000)
      yield* ledger.opened(second, { transactionId: "simulasi-rekap", link: null, code: null })
      yield* pay(twice.params)

      yield* at(4)
      for (const action of ["prepare", "ready", "handover"] as const) yield* desk.act(staff, twice.code, { action })
      yield* at(13)
      yield* (yield* Rental).nightly
      yield* client.orders.submitReturn({ params: twice.params, payload: { receipt: "ASLI2" } })
      yield* desk.act(staff, twice.code, { action: "receive" })
      yield* desk.act(staff, twice.code, { action: "inspect", charge: 100_000, note: "Kabel hilang" })

      const headers = { "x-reroute-key": "kunci-uji" }
      const read = (start: number, end: number) => client.internal.financeEntries({ headers, query: { from: addDays(from, start), to: addDays(from, end) } })
      const rows = yield* read(0, 13)
      const day = (date: string) => (Date.parse(date) - Date.parse(from)) / 86_400_000
      assert.deepStrictEqual(rows.map((r) => [day(r.date), r.kind, r.orderCode === twice.code, r.sales, r.deposit, r.kept, r.received, r.sent]), [
        [0, "payment", false, 200_000, 500_000, 0, 700_000, 0],
        [1, "credit_note", false, -200_000, 0, 0, 0, 0],
        [2, "refund", false, 0, 0, 0, 0, 700_000],
        [3, "payment", true, 200_000, 500_000, 0, 700_000, 0],
        [3, "extra_payment", true, 0, 0, 0, 700_000, 0],
        [13, "deposit_kept", true, 0, 0, 100_000, 0, 0],
      ])
      assert.strictEqual(rows[0]?.time, "09:30")
      assert.match(rows[0]?.number ?? "", /^INV\//)
      assert.match(rows[1]?.number ?? "", /^NK\//)
      assert.deepStrictEqual((yield* read(1, 2)).map((r) => r.kind), ["credit_note", "refund"])
      assert.deepStrictEqual(yield* read(20, 25), [])

      const finance = yield* Finance
      const days = (yield* finance.summary("30")).days
      assert.strictEqual(rows.reduce((sum, r) => sum + r.sales, 0), days.filter((d) => d.date >= from).reduce((sum, d) => sum + d.invoiced - d.credited, 0))
    }))
})
