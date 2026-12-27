import { assert, layer } from "@effect/vitest"
import { addDays } from "@rent/domain"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Inventory } from "../src/modules/inventory/index.ts"
import { freshDatabase } from "./database.ts"
import { NOW, sampleOrder, saveSample } from "./sample.ts"

const today = "2026-12-26"
const week = { from: "2027-01-08", to: "2027-01-19" }

const order = (code: string) => saveSample(sampleOrder({ code }), "preparing")

layer(Inventory.layer.pipe(Layer.provideMerge(freshDatabase)))("stok modem", (it) => {
  it.effect("dua puluh pesanan bersamaan untuk empat modem: tepat empat yang dapat", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const sql = yield* Database
      const stock = yield* Inventory
      const attempt = Effect.fnUntraced(function* (i: number) {
        yield* order(`BARENG-${i}`)
        return yield* stock.hold(`BARENG-${i}`, "ultra", 1, week)
      })
      const results = yield* Effect.all(Array.from({ length: 20 }, (_, i) => sql.withTransaction(attempt(i)).pipe(Effect.result)), { concurrency: "unbounded" })
      assert.strictEqual(results.filter((r) => r._tag === "Success").length, 4)
      assert.strictEqual(yield* stock.free("ultra", week), 0)

      assert.strictEqual((yield* sql`select 1 from orders where code like 'BARENG-%'`).length, 4)
      const [one] = yield* sql<{ readonly orderCode: string }>`select order_code from reservations limit 1`
      yield* stock.release(one?.orderCode ?? "")
      assert.strictEqual(yield* stock.free("ultra", week), 1)
    }))

  it.effect("database menolak satu modem untuk dua sewa yang bertumpuk, walau kodenya lalai", () =>
    Effect.gen(function* () {
      const sql = yield* Database
      yield* order("TUMPUK")
      yield* sql`insert into reservations (order_code, unit_id, period) values ('TUMPUK', 'P-001', '[2027-03-01,2027-03-10]')`
      const clash = yield* sql`insert into reservations (order_code, unit_id, period) values ('TUMPUK', 'P-001', '[2027-03-10,2027-03-12]')`.pipe(Effect.flip)
      assert.strictEqual(clash._tag, "SqlError")
      yield* sql`insert into reservations (order_code, unit_id, period) values ('TUMPUK', 'P-001', '[2027-03-11,2027-03-12]')`
    }))

  it.effect("modem yang belum pulang: penyewa berikutnya dipindahkan, dan dikabarkan kalau tidak ada gantinya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const sql = yield* Database
      const stock = yield* Inventory
      yield* sql`update units set state = 'repair' where tier = 'savvy' and id not in ('S-001', 'S-002')`
      const past = { from: addDays(today, -14), to: addDays(today, -1) }
      const next = { from: addDays(today, 1), to: addDays(today, 9) }

      yield* order("TELAT")
      yield* stock.hold("TELAT", "savvy", 1, past)
      yield* stock.handOut("TELAT")
      yield* order("BERIKUT")
      yield* sql`insert into reservations (order_code, unit_id, period) values ('BERIKUT', 'S-001', daterange(${next.from}::date, ${next.to}::date, '[]'))`

      assert.deepStrictEqual(yield* stock.nightly(today), [])
      const moved = (yield* stock.units).find((u) => u.id === "S-002")
      assert.strictEqual(moved?.orderCode, "BERIKUT")
      assert.strictEqual(yield* stock.free("savvy", { from: today, to: today }), 1)
      assert.strictEqual(yield* stock.free("savvy", next), 0)

      yield* stock.handOut("BERIKUT")
      yield* order("KETIGA")
      yield* sql`insert into reservations (order_code, unit_id, period) values ('KETIGA', 'S-001', daterange(${addDays(today, 4)}::date, ${addDays(today, 6)}::date))`
      assert.deepStrictEqual(yield* stock.nightly(addDays(today, 1)), [{ orderCode: "KETIGA", from: addDays(today, 4) }])
      assert.strictEqual((yield* stock.handOut("KETIGA").pipe(Effect.flip))._tag, "UnitNotHome")

      yield* stock.takeBack("TELAT", "home")
      yield* stock.handOut("KETIGA")
      assert.strictEqual((yield* stock.setState("S-001", "repair").pipe(Effect.flip))._tag, "UnitNotHome")
    }))
})
