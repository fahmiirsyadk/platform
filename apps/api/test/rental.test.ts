import { assert, layer } from "@effect/vitest"
import { addDays, rentalRules } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Rental } from "../src/modules/rental/index.ts"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { NOW } from "./sample.ts"
import { account, end, makeClient, moneyAccounted, order, staff, start, testServer } from "./server.ts"

layer(testServer)("sewa menurut tanggal", (it) => {
  const handed = Effect.fnUntraced(function* (client: Effect.Success<typeof makeClient>, key: string, from = start, to = end) {
    const desk = yield* StaffDesk
    const { code } = yield* client.orders.create({ payload: { ...order(key, 1, from, to), refund: account } })
    yield* client.sandbox.pay({ params: { code } })
    for (const action of ["prepare", "ready", "handover"] as const) yield* desk.act(staff, code, { action })
    return code
  })
  const on = (date: string) => TestClock.setTime(Date.parse(`${date}T00:10:00+07:00`))

  it.effect("aktif, jatuh tempo, telat, resi ditolak, lalu denda dihitung sekali dari tanggal bukti", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const rental = yield* Rental
      const desk = yield* StaffDesk
      const code = yield* handed(client, "waktu")
      const params = { code }
      const status = Effect.map(client.orders.get({ params }), (o) => o.status)

      yield* on(start)
      yield* rental.nightly
      assert.strictEqual(yield* status, "active")
      yield* on(addDays(end, 3))
      yield* rental.nightly
      yield* rental.nightly
      assert.strictEqual(yield* status, "overdue")

      yield* client.orders.submitReturn({ params, payload: { receipt: "PALSU1" } })
      yield* on(addDays(end, 5))
      assert.strictEqual((yield* desk.act(staff, code, { action: "reject_return" })).returnProof, undefined)
      yield* client.orders.submitReturn({ params, payload: { receipt: "ASLI1" } })
      yield* on(addDays(end, 9))
      yield* desk.act(staff, code, { action: "receive" })
      const closed = yield* desk.act(staff, code, { action: "inspect", charge: 100_000, note: "Kabel hilang" })
      assert.deepStrictEqual(closed.deposit, { state: "refunding", amount: 500_000, fee: 150_000, charge: 100_000 })
      assert.deepStrictEqual(closed.refunds.map(({ cause, amount, state }) => ({ cause, amount, state })), [{ cause: "deposit", amount: 250_000, state: "ready" }])
      assert.strictEqual((yield* desk.act(staff, code, { action: "inspect", charge: 0, note: "" }).pipe(Effect.flip))._tag, "InvalidTransition")
    }))

  it.effect("tidak pernah kembali: dianggap hilang, dan depositnya habis", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const rental = yield* Rental
      const desk = yield* StaffDesk
      const code = yield* handed(client, "hilang")
      yield* on(addDays(end, rentalRules.returnGraceDays + rentalRules.lostAfterDays + 1))
      for (let i = 0; i < 2; i++) yield* rental.nightly
      assert.strictEqual((yield* client.orders.get({ params: { code } })).status, "damaged_or_lost")
      const closed = yield* desk.act(staff, code, { action: "inspect", charge: 500_000, note: "Tidak kembali" })
      assert.strictEqual(closed.deposit?.state, "forfeited")
      assert.deepStrictEqual(closed.refunds, [])
      const sql = yield* Database
      assert.strictEqual((yield* sql`select 1 from units where state = 'lost'`).length, 1)
    }))

  it.effect("diserahkan langsung sebelum waktunya: tanpa denda, deposit utuh", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const rental = yield* Rental
      const desk = yield* StaffDesk
      const code = yield* handed(client, "cepat")
      yield* on(addDays(start, 1))
      yield* rental.nightly
      yield* desk.act(staff, code, { action: "receive" })
      const closed = yield* desk.act(staff, code, { action: "inspect", charge: 0, note: "" })
      assert.strictEqual(closed.status, "closed")
      assert.strictEqual(closed.refunds[0]?.amount, 500_000)
    }))

  it.effect("modem penyewa sebelumnya belum pulang dan tidak ada gantinya: batal di hari berangkat, uang kembali penuh", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const rental = yield* Rental
      const sql = yield* Database
      yield* sql`update units set state = 'repair' where tier = 'savvy' and state = 'home' and id <> (select min(id) from units where tier = 'savvy' and state = 'home')`
      yield* handed(client, "pertama")
      const from = addDays(end, 9)
      const next = yield* client.orders.create({ payload: { ...order("kedua", 1, from, addDays(from, 4)), refund: account } })
      const params = { code: next.code }
      yield* client.sandbox.pay({ params })

      yield* on(addDays(from, -1))
      for (let i = 0; i < 3; i++) yield* rental.nightly
      assert.strictEqual((yield* client.orders.get({ params })).status, "paid")
      yield* on(from)
      yield* rental.nightly
      const cancelled = yield* client.orders.get({ params })
      assert.strictEqual(cancelled.status, "cancelled")
      moneyAccounted(cancelled, 700_000)
    }))
})
