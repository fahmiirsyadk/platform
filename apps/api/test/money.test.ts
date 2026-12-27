import { assert, layer } from "@effect/vitest"
import { addDays } from "@rent/domain"
import { Effect, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Notifications } from "../src/modules/notification/index.ts"
import { Ordering } from "../src/modules/ordering/index.ts"
import { Ledger, SandboxPayments } from "../src/modules/payment/index.ts"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { NOW } from "./sample.ts"
import { Outside, account, end, guestClient, makeClient, moneyAccounted, order, simOrder, staff, start, testServer } from "./server.ts"

const payQuietly = Effect.fnUntraced(function* (code: string) {
  const [payment] = yield* (yield* Ledger).unpaid(code)
  yield* (yield* SandboxPayments).settle(payment?.transactionId ?? "")
})

layer(testServer)("uang", (it) => {
  it.effect("klik ganda bersamaan hanya membuat satu pesanan dan satu tagihan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const sql = yield* Database
      const made = yield* Effect.all(Array.from({ length: 8 }, () => client.orders.create({ payload: order("ganda") })), { concurrency: "unbounded" })
      assert.strictEqual(new Set(made.map((o) => o.code)).size, 1)
      assert.strictEqual((yield* sql`select 1 from payments`).length, 1)
      assert.strictEqual((yield* sql`select 1 from reservations`).length, 1)
    }))

  it.effect("bayar di detik terakhir tanpa pemberitahuan: ditemukan pencocokan, dan pesanannya hidup lagi", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const ordering = yield* Ordering
      const { code } = yield* client.orders.create({ payload: order("telat") })
      const params = { code }
      yield* TestClock.adjust("61 minutes")
      yield* ordering.expireDue
      assert.strictEqual((yield* client.orders.get({ params })).status, "expired")

      yield* payQuietly(code)
      assert.isAbove(yield* ordering.reconcile, 0)
      const back = yield* client.orders.get({ params })
      assert.strictEqual(back.status, "paid")
      assert.strictEqual(back.invoice, "INV/2026/12/0001")
      moneyAccounted(back, 700_000)

      yield* ordering.reconcile
      assert.strictEqual((yield* client.orders.get({ params })).events.filter((e) => e.status === "paid").length, 1)
    }))

  it.effect("uang telat, modemnya sudah dipesan orang lain: semuanya dikembalikan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const ordering = yield* Ordering
      const later = [addDays(start, 40), addDays(end, 40)] as const
      const late = yield* client.orders.create({ payload: order("kalah", 5, ...later) })
      yield* TestClock.adjust("61 minutes")
      yield* ordering.expireDue
      yield* client.orders.create({ payload: order("menang-1", 5, ...later) })
      yield* client.orders.create({ payload: order("menang-2", 5, ...later) })

      yield* payQuietly(late.code)
      yield* ordering.reconcile
      const lost = yield* client.orders.get({ params: { code: late.code } })
      assert.strictEqual(lost.status, "expired")
      assert.strictEqual(lost.invoice, null)
      assert.deepStrictEqual(lost.refunds.map(({ cause, amount }) => ({ cause, amount })), [{ cause: "late_payment", amount: 3_500_000 }])
      moneyAccounted(lost, 3_500_000)
    }))

  it.effect("dua tagihan sama-sama dibayar: yang kedua dikembalikan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const ledger = yield* Ledger
      const { code } = yield* client.orders.create({ payload: order("dobel") })
      const second = yield* ledger.bill(code, 700_000)
      yield* ledger.opened(second, { transactionId: "simulasi-kedua", link: null, code: null })
      yield* client.sandbox.pay({ params: { code } })
      const paid = yield* client.orders.get({ params: { code } })
      assert.strictEqual(paid.status, "paid")
      assert.deepStrictEqual(paid.refunds.map((r) => r.cause), ["double_payment"])
      moneyAccounted(paid, 1_400_000)
    }))

  it.effect("batal: gratis sampai barangnya diambil, uangnya kembali sekali, dan hanya setelah ada rekeningnya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const stranger = yield* guestClient
      const desk = yield* StaffDesk
      const { code } = yield* client.orders.create({ payload: simOrder("batal") })
      const params = { code }
      assert.strictEqual((yield* client.orders.cancel({ params }).pipe(Effect.flip))._tag, "InvalidTransition")
      yield* client.sandbox.pay({ params })
      yield* client.sandbox.advance({ params })
      assert.strictEqual((yield* client.sandbox.advance({ params })).status, "ready_for_pickup")

      assert.strictEqual((yield* stranger.orders.cancel({ params }).pipe(Effect.flip))._tag, "NotSignedIn")
      const cancelled = yield* client.orders.cancel({ params })
      assert.strictEqual(cancelled.status, "cancelled")
      moneyAccounted(cancelled, 69_000)
      const [refund] = cancelled.refunds
      assert.strictEqual(refund?.state, "needs_account")
      assert.strictEqual((yield* desk.refundSent(staff, refund?.id ?? "", "TRF1").pipe(Effect.flip))._tag, "RefundNotFound")

      assert.strictEqual((yield* stranger.orders.setRefundAccount({ params, payload: account }).pipe(Effect.flip))._tag, "NotSignedIn")
      yield* client.orders.setRefundAccount({ params, payload: account })
      const hijack = yield* client.orders.setRefundAccount({ params, payload: { ...account, number: "999999999" } }).pipe(Effect.flip)
      assert.strictEqual(hijack._tag, "RefundNotFound")

      const sent = yield* Effect.all([1, 2, 3].map((n) => desk.refundSent(staff, refund?.id ?? "", `TRF${n}`).pipe(Effect.result)), { concurrency: "unbounded" })
      assert.strictEqual(sent.filter((r) => r._tag === "Success").length, 1)
      assert.strictEqual((yield* client.orders.invoice({ params })).credits[0]?.amount, 69_000)
      assert.strictEqual((yield* client.orders.cancel({ params }).pipe(Effect.flip))._tag, "InvalidTransition")
    }))

  it.effect("batal dan kirim ditekan bersamaan: hanya satu yang terjadi", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const desk = yield* StaffDesk
      const { code } = yield* client.orders.create({ payload: order("rebutan") })
      const params = { code }
      yield* client.sandbox.pay({ params })
      yield* desk.act(staff, code, { action: "prepare" })
      yield* desk.act(staff, code, { action: "ready" })
      const both = yield* Effect.all([client.orders.cancel({ params }).pipe(Effect.result), desk.act(staff, code, { action: "handover" }).pipe(Effect.result)], { concurrency: "unbounded" })
      assert.strictEqual(both.filter((r) => r._tag === "Success").length, 1)
    }))
})

layer(testServer)("data pribadi dan staf", (it) => {
  it.effect("kode pesanan saja tidak membuka alamat dan nomor", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const stranger = yield* guestClient
      const address = { kind: "rumah", name: "Rani", phone: "081234567890", province: "DKI Jakarta", city: "Jakarta Selatan", district: "Setiabudi", village: "Kuningan Timur", postal: "12950", street: "Jl. Contoh No. 7", note: "Pagar hijau" } as const
      const { code } = yield* client.orders.create({ payload: { ...order("alamat"), delivery: { method: "courier", address }, refund: account } })
      const seen = yield* stranger.orders.get({ params: { code } })
      const text = JSON.stringify(seen)
      for (const secret of ["rani@example.com", "3456 7890", "81234567890", "Jl. Contoh", "Pagar hijau", "1234567890"]) assert.notInclude(text, secret)
      assert.include(text, "Setiabudi")
    }))

  it.effect("tanpa masuk sebagai staf, tidak ada pintu staf yang terbuka", () =>
    Effect.gen(function* () {
      const client = yield* makeClient
      assert.strictEqual(yield* client.staff.me(), null)
      const refused = yield* Effect.all([
        client.staff.orders({ query: {} }).pipe(Effect.flip),
        client.staff.refunds().pipe(Effect.flip),
        client.staff.units().pipe(Effect.flip),
        client.staff.report().pipe(Effect.flip),
        client.staff.finance({ query: { range: "7" } }).pipe(Effect.flip),
        client.staff.invoices({ query: { range: "7" } }).pipe(Effect.flip),
        client.staff.act({ params: { code: "RR-X" }, payload: { action: "prepare" } }).pipe(Effect.flip),
        client.internal.report({ headers: { "x-reroute-key": "" } }).pipe(Effect.flip),
      ])
      assert.deepStrictEqual([...new Set(refused.map((e) => e._tag))], ["NotStaff"])
    }))
})

layer(testServer)("kabar", (it) => {
  it.effect("setiap langkah mengabari sekali, dan pengingat bayar tidak dikirim setelah lunas", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const outside = yield* Outside
      const messages = yield* Notifications
      const { code } = yield* client.orders.create({ payload: simOrder("kabar") })
      const params = { code }
      yield* messages.dispatch
      yield* client.sandbox.pay({ params })
      yield* TestClock.adjust("50 minutes")
      yield* Effect.all([messages.dispatch, messages.dispatch, messages.dispatch], { concurrency: "unbounded" })
      yield* client.orders.cancel({ params })
      yield* messages.dispatch
      const sent = (yield* Ref.get(outside.mail)).map((m) => `${m.template} ${m.channel}`).toSorted()
      assert.deepStrictEqual(sent, ["account_needed email", "account_needed whatsapp", "order_cancelled email", "order_created email", "order_paid email", "order_paid whatsapp"])
    }))
})
