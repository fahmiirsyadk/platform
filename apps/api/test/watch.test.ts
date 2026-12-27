import { assert, layer } from "@effect/vitest"
import { Effect, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Notifications } from "../src/modules/notification/index.ts"
import { Watch } from "../src/modules/watch/index.ts"
import { NOW, sampleOrder, saveSample } from "./sample.ts"
import { Outside, testServer } from "./server.ts"
import { seat, send } from "./staff.ts"

const boss = "admin@reroute.test"

let hour = 0
const calm = Effect.gen(function* () {
  yield* TestClock.setTime(NOW + ++hour * 60 * 60_000)
  const sql = yield* Database
  const watch = yield* Watch
  const { letters, lettersDown } = yield* Outside
  yield* sql`delete from messages`
  yield* sql`delete from staff`
  yield* sql`insert into staff (contact, name, role) values (${boss}, 'Admin', 'admin'), ('gudang@reroute.test', 'Gudang', 'operations')`
  yield* Ref.set(lettersDown, false)
  yield* watch.check
  yield* Ref.set(letters, [])
  const subjects = Effect.map(Ref.getAndSet(letters, []), (all) => all.map(({ to, subject }) => `${to} ${subject}`))
  return { sql, watch, subjects, letters, lettersDown }
}).pipe(Effect.orDie)

layer(testServer)("alert admin", (it) => {
  it.effect("pesan yang macet dikabarkan sekali, lagi kalau gagal, lalu saat pulih", () =>
    Effect.gen(function* () {
      const { sql, watch, subjects } = yield* calm
      const messages = yield* Notifications
      const order = sampleOrder({ code: "RR-ALERT001" })
      yield* saveSample(order)
      yield* messages.write({ template: "order_created", orderCode: order.code })
      yield* sql`update messages set attempts = 1`
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [], "satu kali gagal belum dikabarkan")

      yield* sql`update messages set attempts = 2`
      yield* watch.check
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Perlu dilihat: 1 pesan belum terkirim`])

      yield* sql`update messages set state = 'failed', attempts = 8`
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Perlu dilihat: 1 pesan gagal terkirim`])
      assert.deepStrictEqual((yield* watch.troubles).map(({ id, href }) => [id, href]), [["messages", "/pesan"]])

      yield* TestClock.adjust("24 hours")
      yield* watch.check
      assert.strictEqual((yield* subjects).length, 1, "yang belum diurus diingatkan sehari sekali")

      yield* sql`update messages set state = 'sent'`
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Sudah pulih: 1 pesan gagal terkirim`])
      assert.deepStrictEqual(yield* watch.troubles, [])
    }))

  it.effect("alert yang tidak sampai dicoba lagi, dan tetap terlihat di CMS", () =>
    Effect.gen(function* () {
      const { watch, subjects, lettersDown } = yield* calm
      yield* Ref.set(lettersDown, true)
      yield* watch.failed(500, "POST", "/api/orders/RR-RAHASIA01/pay?kunci=1")
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [])
      const { body } = yield* send("GET", "/staff/troubles", yield* seat("admin"))
      assert.include(JSON.stringify(body), "terakhir di POST /api/orders.")
      assert.notInclude(JSON.stringify(body), "RAHASIA")
      yield* Ref.set(lettersDown, false)
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Perlu dilihat: Server menjawab error`])
      yield* TestClock.adjust("10 minutes")
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Sudah pulih: Server menjawab error`])
    }))

  it.effect("pekerjaan yang gagal terus dikabarkan setelah semenit, bukan saat tersendat sekali", () =>
    Effect.gen(function* () {
      const { watch, subjects } = yield* calm
      yield* watch.ran("eSIM", false)
      yield* watch.check
      yield* watch.ran("eSIM", true)
      yield* TestClock.adjust("1 minute")
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [])
      yield* watch.ran("eSIM", false)
      yield* TestClock.adjust("1 minute")
      yield* watch.ran("eSIM", false)
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Perlu dilihat: Pekerjaan "eSIM" gagal terus`])
      yield* watch.ran("eSIM", true)
      yield* watch.check
      assert.deepStrictEqual(yield* subjects, [`${boss} Sudah pulih: Pekerjaan "eSIM" gagal terus`])
    }))

  it.effect("jawaban 503 dari API terhitung, dan baru dikabarkan kalau berulang", () =>
    Effect.gen(function* () {
      const { watch, subjects, lettersDown } = yield* calm
      yield* Ref.set(lettersDown, true)
      const ask = send("POST", "/account/code", null, { contact: "coba@example.com" })
      assert.strictEqual((yield* ask).status, 503)
      yield* ask
      yield* watch.check
      assert.deepStrictEqual(yield* watch.troubles, [])
      yield* ask
      yield* watch.check
      assert.deepStrictEqual((yield* watch.troubles).map(({ id }) => id), ["provider"])
      assert.strictEqual((yield* send("GET", "/staff/team", null)).status, 403)
      assert.strictEqual((yield* send("POST", "/account/code", null, { salah: true })).status, 400)
      assert.strictEqual((yield* send("GET", "/tidak-ada", null)).status, 404)
      yield* watch.check
      assert.strictEqual((yield* watch.troubles).length, 1)
      yield* Ref.set(lettersDown, false)
      yield* watch.check
      assert.strictEqual((yield* subjects).length, 1)
    }))
})
