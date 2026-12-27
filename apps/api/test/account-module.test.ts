import { assert, layer } from "@effect/vitest"
import { accountRules, todayInJakarta } from "@rent/domain"
import { Clock, Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Accounts, CodeSender, SandboxInbox } from "../src/modules/account/index.ts"
import { freshDatabase } from "./database.ts"
import { NOW } from "./sample.ts"

const DAY_MS = 86_400_000
const WIB_MS = 7 * 3_600_000
const shape = (error: object) => Object.fromEntries(Object.entries(error).filter(([key]) => key !== "message"))

const nextMidnight = (now: number) => (Math.floor((now + WIB_MS) / DAY_MS) + 1) * DAY_MS - WIB_MS

const Sender = Layer.succeed(CodeSender, CodeSender.of({ send: () => Effect.void }))

layer(Accounts.layerNoDeps.pipe(Layer.provide(Sender), Layer.provideMerge(SandboxInbox.layer(true)), Layer.provideMerge(freshDatabase)))("modul akun di PostgreSQL", (it) => {
  it.effect("alur biasa: kode salah dihitung, kode benar masuk sekali, sesi bisa dipakai lalu keluar", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const contact = "0812 1000 0001"
      const sent = yield* accounts.requestCode(contact)
      assert.deepStrictEqual(sent, { channel: "whatsapp", value: "6281210000001" })
      const code = (yield* inbox.read(contact)) ?? ""
      assert.match(code, /^\d{6}$/)

      const wrong = yield* accounts.signIn(contact, code === "000000" ? "111111" : "000000").pipe(Effect.flip)
      assert.deepStrictEqual(shape(wrong), { _tag: "CodeInvalid", left: accountRules.codeTries - 1 })

      const signed = yield* accounts.signIn(contact, code)
      assert.deepStrictEqual(signed.contact, sent)
      assert.match(signed.token, /^[0-9a-f]{64}$/)
      assert.deepStrictEqual(yield* accounts.whoIs(signed.token), sent)

      const again = yield* accounts.signIn(contact, code).pipe(Effect.flip)
      assert.deepStrictEqual(shape(again), { _tag: "CodeInvalid", left: 0 })

      yield* accounts.signOut(signed.token)
      assert.strictEqual(yield* accounts.whoIs(signed.token), null)
      assert.strictEqual(yield* accounts.whoIs(undefined), null)
    }))

  it.effect("kode salah lima kali hangus, dan kode baru mengembalikan jatah percobaan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const contact = "tebak@example.com"
      yield* accounts.requestCode(contact)
      const first = (yield* inbox.read(contact)) ?? ""
      const lefts: Array<number> = []
      for (let i = 0; i < accountRules.codeTries; i++) {
        const failed = yield* accounts.signIn(contact, "bukan-kode").pipe(Effect.flip)
        if (failed._tag === "CodeInvalid") lefts.push(failed.left)
      }
      assert.deepStrictEqual(lefts, [4, 3, 2, 1, 0])
      const burnt = yield* accounts.signIn(contact, first).pipe(Effect.flip)
      assert.deepStrictEqual(shape(burnt), { _tag: "CodeInvalid", left: 0 })

      yield* TestClock.adjust("31 seconds")
      yield* accounts.requestCode(contact)
      const second = (yield* inbox.read(contact)) ?? ""
      const signed = yield* accounts.signIn(contact, second)
      assert.strictEqual(signed.contact.value, "tebak@example.com")
    }))

  it.effect("kode kedaluwarsa setelah sepuluh menit", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const contact = "0812 1000 0002"
      yield* accounts.requestCode(contact)
      const code = (yield* inbox.read(contact)) ?? ""
      yield* TestClock.adjust("11 minutes")
      const late = yield* accounts.signIn(contact, code).pipe(Effect.flip)
      assert.deepStrictEqual(shape(late), { _tag: "CodeInvalid", left: 0 })
    }))

  it.effect("minta kode terlalu cepat ditolak dengan sisa detiknya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const contact = "0812 1000 0003"
      yield* accounts.requestCode(contact)
      yield* TestClock.adjust("10 seconds")
      const soon = yield* accounts.requestCode(contact).pipe(Effect.flip)
      assert.deepStrictEqual(shape(soon), { _tag: "CodeTooSoon", seconds: accountRules.resendSeconds - 10 })
    }))

  it.effect("batas harian: kode ke-sebelas ditolak sampai tengah malam WIB, lalu bisa lagi besoknya", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const contact = "daily@example.com"
      for (let i = 0; i < accountRules.codesPerDay; i++) {
        if (i > 0) yield* TestClock.adjust(`${accountRules.resendSeconds + 1} seconds`)
        yield* accounts.requestCode(contact)
      }
      yield* TestClock.adjust(`${accountRules.resendSeconds + 1} seconds`)
      const now = yield* Clock.currentTimeMillis
      assert.strictEqual(todayInJakarta(now), todayInJakarta(NOW))
      const limited = yield* accounts.requestCode(contact).pipe(Effect.flip)
      assert.deepStrictEqual(shape(limited), { _tag: "CodeTooSoon", seconds: Math.ceil((nextMidnight(now) - now) / 1000) })

      yield* TestClock.setTime(nextMidnight(now) + 60_000)
      const next = yield* accounts.requestCode(contact)
      assert.strictEqual(next.value, "daily@example.com")
      const sent = yield* Effect.flatMap(Database, (sql) => sql<{ readonly sentToday: number }>`select sent_today from sign_in_codes where contact = ${contact}`)
      assert.deepStrictEqual(sent, [{ sentToday: 1 }])
    }))

  it.effect("dua permintaan kode bersamaan: hanya satu yang menghasilkan kode", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const contact = "0812 1000 0004"
      const results = yield* Effect.all(
        Array.from({ length: 2 }, () => accounts.requestCode(contact).pipe(Effect.result)),
        { concurrency: "unbounded" },
      )
      assert.strictEqual(results.filter((r) => r._tag === "Success").length, 1)
      assert.strictEqual(results.filter((r) => r._tag === "Failure" && r.failure._tag === "CodeTooSoon").length, 1)
    }))

  it.effect("sepuluh tebakan salah bersamaan hanya terhitung lima", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const sql = yield* Database
      const contact = "0812 1000 0005"
      yield* accounts.requestCode(contact)
      const results = yield* Effect.all(
        Array.from({ length: 10 }, (_, i) => accounts.signIn(contact, `x${i}`).pipe(Effect.flip)),
        { concurrency: "unbounded" },
      )
      const lefts = results.map((r) => (r._tag === "CodeInvalid" ? r.left : -1)).filter((left) => left > 0).sort()
      assert.deepStrictEqual(lefts, [1, 2, 3, 4])
      assert.strictEqual(results.length, 10)
      const [row] = yield* sql<{ readonly triesLeft: number }>`select tries_left from sign_in_codes where contact = ${"6281210000005"}`
      assert.strictEqual(row?.triesLeft, 0)
    }))

  it.effect("dua masuk bersamaan dengan kode yang benar: hanya satu yang berhasil", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const contact = "0812 1000 0006"
      yield* accounts.requestCode(contact)
      const code = (yield* inbox.read(contact)) ?? ""
      const results = yield* Effect.all(
        Array.from({ length: 2 }, () => accounts.signIn(contact, code).pipe(Effect.result)),
        { concurrency: "unbounded" },
      )
      assert.strictEqual(results.filter((r) => r._tag === "Success").length, 1)
    }))

  it.effect("tabel hanya menyimpan hash, bukan kode atau token asli", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const sql = yield* Database
      const contact = "0812 1000 0007"
      yield* accounts.requestCode(contact)
      const code = (yield* inbox.read(contact)) ?? ""
      const [codeRow] = yield* sql<{ readonly codeHash: string }>`select code_hash from sign_in_codes where contact = ${"6281210000007"}`
      assert.match(codeRow?.codeHash ?? "", /^[0-9a-f]{64}$/)
      assert.notStrictEqual(codeRow?.codeHash, code)
      const { token } = yield* accounts.signIn(contact, code)

      const [sessionRow] = yield* sql<{ readonly tokenHash: string }>`select token_hash from sessions where contact = ${"6281210000007"}`
      assert.match(sessionRow?.tokenHash ?? "", /^[0-9a-f]{64}$/)
      assert.notStrictEqual(sessionRow?.tokenHash, token)

      const dump = JSON.stringify(yield* sql`select * from sign_in_codes`) + JSON.stringify(yield* sql`select * from sessions`)
      assert.notInclude(dump, code)
      assert.notInclude(dump, token)
    }))

  it.effect("sesi habis setelah tiga puluh hari", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const contact = "0812 1000 0008"
      yield* accounts.requestCode(contact)
      const code = (yield* inbox.read(contact)) ?? ""
      const { token } = yield* accounts.signIn(contact, code)

      yield* TestClock.adjust(`${accountRules.sessionDays - 1} days`)
      assert.notStrictEqual(yield* accounts.whoIs(token), null)
      yield* TestClock.adjust("2 days")
      assert.strictEqual(yield* accounts.whoIs(token), null)
    }))
})
