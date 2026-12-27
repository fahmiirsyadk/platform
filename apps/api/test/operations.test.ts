import { assert, layer } from "@effect/vitest"
import { OperationsSummary, addDays, todayInJakarta } from "@rent/domain"
import { Effect, Schema } from "effect"
import { TestClock } from "effect/testing"
import { NOW, sampleOrder, saveSample } from "./sample.ts"
import { makeClient, order, testServer } from "./server.ts"
import { seat, send } from "./staff.ts"

const day = 24 * 60 * 60 * 1000
const today = todayInJakarta(NOW)

const summaryAs = Effect.fnUntraced(function* (token: string) {
  const reply = yield* send("GET", "/staff/operations", token)
  assert.strictEqual(reply.status, 200)
  return Schema.decodeUnknownSync(OperationsSummary)(reply.body)
})

const planted = (code: string, start: string, end: string, quantity = 1, createdAt = NOW) =>
  sampleOrder({ code, createdAt, selection: { destination: "japan", planId: "wifi-japan-savvy", quantity, start, end } })

layer(testServer)("operasional", (it) => {
  it.effect("pesanan yang belum dibayar tidak muncul; yang sudah dibayar menunggu disiapkan, lalu diserahkan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const tokenOps = yield* seat("operations")
      const client = yield* makeClient
      const find = (code: string) => Effect.map(summaryAs(tokenOps), (s) => s.tasks.find((t) => t.code === code))

      const { code } = yield* client.orders.create({ payload: order("ops-siap") })
      assert.isUndefined(yield* find(code))

      yield* client.sandbox.pay({ params: { code } })
      const paid = yield* find(code)
      assert.strictEqual(paid?.work, "prepare")
      assert.strictEqual(paid?.due, addDays(today, 8))
      assert.strictEqual(paid?.delivery, "booth")
      assert.strictEqual(paid?.quantity, 1)
      assert.strictEqual(paid?.units.length, 1)
      assert.match(paid?.units[0] ?? "", /^S-\d{3}$/)

      const acted = yield* send("POST", `/staff/orders/${code}/act`, tokenOps, { action: "prepare" })
      assert.strictEqual(acted.status, 200)
      const prepared = yield* find(code)
      assert.strictEqual(prepared?.work, "hand_over")
      assert.strictEqual(prepared?.status, "preparing")
      assert.deepStrictEqual(prepared?.units, paid?.units)
    }))

  it.effect("hari keluar dan kembali memakai jumlah modem; yang sudah lewat pindah ke hari ini, yang telat tidak dihitung kembali", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const tokenOps = yield* seat("operations")
      const client = yield* makeClient
      const before = (yield* summaryAs(tokenOps)).days

      const { code } = yield* client.orders.create({ payload: order("ops-hari", 2, addDays(today, 5), addDays(today, 9)) })
      yield* client.sandbox.pay({ params: { code } })
      yield* saveSample(planted("LEWAT-1", addDays(today, -1), addDays(today, 2), 2, NOW - 5 * day), "paid")
      yield* saveSample(planted("TELAT-1", addDays(today, -20), addDays(today, -3)), "overdue")

      const after = yield* summaryAs(tokenOps)
      assert.deepStrictEqual(after.days.map((d) => d.date), [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i)))
      const moved = after.days.map((d, i) => ({ out: d.out - (before[i]?.out ?? 0), back: d.back - (before[i]?.back ?? 0) }))
      assert.deepStrictEqual(moved, [
        { out: 2, back: 0 },
        { out: 0, back: 0 },
        { out: 0, back: 0 },
        { out: 2, back: 0 },
        { out: 0, back: 2 },
        { out: 0, back: 0 },
        { out: 0, back: 0 },
      ])

      const telat = after.tasks.find((t) => t.code === "TELAT-1")
      assert.strictEqual(telat?.work, "chase")
      assert.strictEqual(telat?.due, addDays(today, -1))
    }))

  it.effect("daftar diurutkan menurut tenggat, lalu menurut waktu pesan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const tokenOps = yield* seat("operations")
      yield* saveSample(planted("DUE-PERIKSA", addDays(today, -20), addDays(today, 1)), "received")
      yield* saveSample(planted("DUE-TELAT", addDays(today, -20), addDays(today, -10)), "overdue")
      yield* saveSample(planted("TIE-BARU", addDays(today, -20), addDays(today, -10), 1, NOW - day), "overdue")
      yield* saveSample(planted("TIE-LAMA", addDays(today, -20), addDays(today, -10), 1, NOW - 5 * day), "overdue")
      yield* saveSample(planted("DUE-RETUR", addDays(today, -20), addDays(today, 0)), "return_in_transit")

      const list = (yield* summaryAs(tokenOps)).tasks
      for (const [i, a] of list.entries()) {
        const b = list[i + 1]
        if (b) assert.isTrue(a.due < b.due || (a.due === b.due && a.createdAt <= b.createdAt), `${a.code} sebelum ${b.code}`)
      }
      const ours = list.filter((t) => t.code.startsWith("DUE-") || t.code.startsWith("TIE-"))
      assert.deepStrictEqual(ours.map((t) => t.code), ["TIE-LAMA", "TIE-BARU", "DUE-TELAT", "DUE-RETUR", "DUE-PERIKSA"])
    }))

  it.effect("armada: tiga baris berurutan, dan jumlahnya tetap sesudah satu modem masuk perbaikan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const tokenOps = yield* seat("operations")
      const start = (yield* summaryAs(tokenOps)).fleet
      assert.deepStrictEqual(start.map((r) => [r.tier, r.home + r.out + r.repair + r.lost]), [["savvy", 12], ["plus", 12], ["ultra", 4]])
      assert.deepStrictEqual(start.map((r) => r.home), [12, 12, 4])

      const repaired = yield* send("POST", "/staff/units/S-012", tokenOps, { state: "repair" })
      assert.strictEqual(repaired.status, 200)
      assert.deepStrictEqual((yield* summaryAs(tokenOps)).fleet, [
        { tier: "savvy", home: 11, out: 0, repair: 1, lost: 0 },
        { tier: "plus", home: 12, out: 0, repair: 0, lost: 0 },
        { tier: "ultra", home: 4, out: 0, repair: 0, lost: 0 },
      ])
    }))

  it.effect("pintu /api/staff/operations menolak yang belum masuk dan staf keuangan, dan menerima staf operasional", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const tokenOps = yield* seat("operations")
      const tokenFinance = yield* seat("finance")
      assert.strictEqual((yield* send("GET", "/staff/operations", null)).status, 403)
      assert.strictEqual((yield* send("GET", "/staff/operations", "tidak-dikenal")).status, 403)
      assert.strictEqual((yield* send("GET", "/staff/operations", tokenFinance)).status, 403)
      const summary = yield* summaryAs(tokenOps)
      assert.strictEqual(summary.today, today)
      assert.lengthOf(summary.fleet, 3)
    }))
})
