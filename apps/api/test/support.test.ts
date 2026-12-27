import { assert, layer } from "@effect/vitest"
import { type SupportBoard, type SupportThread, supportRules } from "@rent/domain"
import { Effect, Ref } from "effect"
import { TestClock } from "effect/testing"
import { createHash } from "node:crypto"
import { Database } from "../src/db/index.ts"
import { Notifications } from "../src/modules/notification/index.ts"
import { NOW, sampleOrder, saveSample } from "./sample.ts"
import { Outside, testServer } from "./server.ts"
import { seat, send } from "./staff.ts"

let count = 0
const fresh = Effect.gen(function* () {
  yield* TestClock.setTime(NOW)
  const sql = yield* Database
  const order = sampleOrder({ code: `RR-BANTUAN${++count}` })
  yield* saveSample(order, "active")
  yield* sql`delete from messages`
  yield* sql`delete from support_notes`
  yield* sql`delete from support_threads`
  yield* Ref.set((yield* Outside).mail, [])
  const session = Effect.fnUntraced(function* (token: string, contact: string) {
    yield* sql`insert into sessions (token_hash, contact, channel, expires_at)
      values (${createHash("sha256").update(token).digest("hex")}, ${contact}, 'email', ${new Date(NOW + 60 * 60 * 1000)}) on conflict (token_hash) do nothing`
    return token
  })
  const path = `/orders/${order.code}/support`
  return {
    code: order.code,
    owner: yield* session("token-rani", "rani@example.com"),
    other: yield* session("token-lain", "lain@example.com"),
    staff: yield* seat("operations"),
    read: (token: string | null) => Effect.map(send("GET", path, token), ({ body }) => body as SupportThread),
    report: (text: string, token: string | null = null, topic = "connection") => send("POST", path, token, { topic, text }),
    board: Effect.gen(function* () {
      return (yield* send("GET", "/staff/support", yield* seat("operations"))).body as SupportBoard
    }),
    mail: Effect.gen(function* () {
      yield* (yield* Notifications).dispatch
      return yield* Ref.getAndSet((yield* Outside).mail, [])
    }),
  }
}).pipe(Effect.orDie)

layer(testServer)("laporan pelanggan", (it) => {
  it.effect("tanpa akun pun bisa melapor, tetapi isinya hanya terbaca pemiliknya", () =>
    Effect.gen(function* () {
      const { report, read, owner, other } = yield* fresh
      assert.deepStrictEqual(yield* read(null), { state: null, notes: null })
      const sent = yield* report("  Modemnya tidak mau menyala  ")
      assert.deepStrictEqual(sent, { status: 200, body: { state: "waiting", notes: null } })
      assert.strictEqual((yield* read(other)).notes, null)
      assert.deepStrictEqual((yield* read(owner)).notes?.map(({ from, topic, text }) => [from, topic, text]), [["customer", "connection", "Modemnya tidak mau menyala"]])
    }))

  it.effect("yang terlalu pendek, terlalu panjang, atau pesanan yang tidak ada ditolak", () =>
    Effect.gen(function* () {
      const { report, read } = yield* fresh
      assert.strictEqual((yield* report("mati")).status, 400)
      assert.strictEqual((yield* report("a".repeat(supportRules.longest + 1))).status, 400)
      assert.strictEqual((yield* read(null)).state, null)
      assert.strictEqual((yield* send("POST", "/orders/RR-TIDAKADA00/support", null, { topic: "other", text: "Halo, ada orang?" })).status, 404)
    }))

  it.effect("staf dikabari sekali per antrean, dan laporan yang sama tidak tercatat dua kali", () =>
    Effect.gen(function* () {
      const { report, read, owner, mail, code } = yield* fresh
      yield* report("Modemnya tidak mau menyala")
      yield* report("Modemnya tidak mau menyala")
      yield* report("Sudah dicas semalaman, tetap mati")
      assert.strictEqual((yield* read(owner)).notes?.length, 2)
      const letters = yield* mail
      assert.deepStrictEqual(letters.map(({ template, channel }) => [template, channel]), [["staff_support", "email"]])
      assert.include(letters[0]?.subject, code)
      assert.notInclude(letters[0]?.text, "menyala", "isi laporannya tidak ikut di email")
      for (let n = 3; n <= supportRules.unanswered; n++) assert.strictEqual((yield* report(`Laporan nomor ${n} dari saya`)).status, 200)
      assert.strictEqual((yield* report("Satu lagi supaya antreannya penuh")).status, 429)
    }))

  it.effect("jawaban staf sampai lewat email dan WhatsApp, dan tidak bisa dobel", () =>
    Effect.gen(function* () {
      const { report, read, owner, staff, board, mail, code } = yield* fresh
      yield* report("Modemnya tidak mau menyala")
      yield* mail
      const before = yield* board
      assert.strictEqual(before.waiting, 1)
      assert.strictEqual(before.oldest, NOW)
      const after = before.cases[0]?.notes.at(-1)?.id
      const answer = (text: string) => send("POST", `/staff/support/${code}/answer`, staff, { text, after })
      const both = yield* Effect.all([answer("Tahan tombolnya 10 detik."), answer("Coba kabel lain, ya.")], { concurrency: 2 })
      assert.deepStrictEqual(both.map(({ status }) => status).sort(), [200, 409], "dua staf menjawab bersamaan")
      const letters = yield* mail
      assert.deepStrictEqual(letters.map(({ channel, to }) => [channel, to]).sort(), [["email", "rani@example.com"], ["whatsapp", "6281234567890"]])
      const thread = yield* read(owner)
      const said = thread.notes?.at(-1)
      assert.strictEqual(thread.state, "answered")
      assert.strictEqual(said?.from, "staff")
      for (const { text } of letters) assert.include(text, said?.text ?? "kosong")
      const now = yield* board
      assert.strictEqual(now.waiting, 0)
      assert.strictEqual(now.answered, 1)
      assert.strictEqual(now.cases[0]?.notes.at(-1)?.by, "operations")
    }))

  it.effect("pelanggan yang menulis lagi membatalkan jawaban yang sedang ditulis, dan antreannya terbuka lagi", () =>
    Effect.gen(function* () {
      const { report, staff, board, mail, code } = yield* fresh
      const last = Effect.map(board, ({ cases }) => cases[0]?.notes.at(-1)?.id)
      yield* report("Modemnya tidak mau menyala")
      const seen = yield* last
      yield* report("Eh, sekarang malah panas sekali")
      assert.strictEqual((yield* send("POST", `/staff/support/${code}/answer`, staff, { text: "Coba dicas dulu.", after: seen })).status, 409)
      assert.strictEqual((yield* send("POST", `/staff/support/${code}/close`, staff, { after: yield* last })).status, 200)
      assert.strictEqual((yield* board).cases[0]?.state, "closed")
      assert.strictEqual((yield* send("POST", `/staff/support/${code}/close`, staff, { after: yield* last })).status, 409, "sudah selesai")
      yield* mail
      yield* report("Mati lagi setelah kemarin menyala")
      assert.strictEqual((yield* board).waiting, 1)
      assert.deepStrictEqual((yield* mail).map(({ template }) => template), ["staff_support"])
    }))
})
