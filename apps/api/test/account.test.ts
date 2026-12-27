import { assert, layer } from "@effect/vitest"
import { accountRules, addDays, readContact, todayInJakarta } from "@rent/domain"
import { Effect, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { Accounts, SandboxInbox } from "../src/modules/account/index.ts"
import { Outside, makeClient, testServer } from "./server.ts"

const NOW = Date.parse("2026-12-26T03:00:00Z")
const start = addDays(todayInJakarta(NOW), 10)

layer(testServer)("akun", (it) => {
  it.effect("kode salah dihitung, kode benar hanya berlaku sekali", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const contact = "0812 3456 7890"
      const sent = yield* client.account.requestCode({ payload: { contact } })
      assert.deepStrictEqual(sent, { contact: "6281234567890", channel: "whatsapp" })
      const soon = yield* client.account.requestCode({ payload: { contact: "+62 812-3456-7890" } }).pipe(Effect.flip)
      assert.strictEqual(soon._tag, "CodeTooSoon")

      const { code } = yield* client.sandbox.inbox({ payload: { contact } })
      assert.match(code ?? "", /^\d{6}$/)
      const wrong = yield* client.account.signIn({ payload: { contact, code: "salah" } }).pipe(Effect.flip)
      assert.strictEqual(wrong._tag === "CodeInvalid" && wrong.left, accountRules.codeTries - 1)
      const account = yield* client.account.signIn({ payload: { contact, code: code ?? "" } })
      assert.deepStrictEqual(account, { contact: "6281234567890", channel: "whatsapp", customer: null })
      const again = yield* client.account.signIn({ payload: { contact, code: code ?? "" } }).pipe(Effect.flip)
      assert.strictEqual(again._tag === "CodeInvalid" && again.left, 0)
    }))

  it.effect("kode hangus setelah lima kali salah atau sepuluh menit", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const contact = "tebak@example.com"
      yield* client.account.requestCode({ payload: { contact } })
      for (let i = 0; i < accountRules.codeTries; i++) yield* client.account.signIn({ payload: { contact, code: "x" } }).pipe(Effect.flip)
      const first = (yield* client.sandbox.inbox({ payload: { contact } })).code ?? ""
      const burnt = yield* client.account.signIn({ payload: { contact, code: first } }).pipe(Effect.flip)
      assert.strictEqual(burnt._tag, "CodeInvalid")

      yield* TestClock.adjust("31 seconds")
      yield* client.account.requestCode({ payload: { contact } })
      const second = (yield* client.sandbox.inbox({ payload: { contact } })).code ?? ""
      yield* TestClock.adjust("11 minutes")
      const late = yield* client.account.signIn({ payload: { contact, code: second } }).pipe(Effect.flip)
      assert.strictEqual(late._tag, "CodeInvalid")
    }))

  it.effect("tanpa masuk tidak ada pesanan yang terbuka, dan setelah masuk datanya dari pesanan terakhir", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      assert.strictEqual(yield* client.account.me(), null)
      assert.strictEqual((yield* client.account.orders().pipe(Effect.flip))._tag, "NotSignedIn")

      const customer = { name: "Rani Putri", email: "Rani@Example.com", whatsapp: "0811 2222 3333" }
      yield* client.orders.create({
        payload: {
          idempotencyKey: "akun",
          selection: { destination: "japan", planId: "wifi-japan-savvy", quantity: 1, start, end: addDays(start, 4) },
          delivery: { method: "booth", boothId: "cgk-t3", date: addDays(start, -1) },
          customer,
          paymentMethod: "qris",
          refund: { bank: "BCA", number: "1234567890", owner: "Rani Putri" },
          expectedTotal: 700_000,
        },
      })
      const contact = "rani@example.com"
      yield* client.account.requestCode({ payload: { contact } })
      const { code } = yield* client.sandbox.inbox({ payload: { contact } })
      const account = yield* client.account.signIn({ payload: { contact, code: code ?? "" } })
      assert.deepStrictEqual(account.customer, customer)
    }))

  it.effect("kodenya langsung dikirim ke alamatnya, tanpa lewat antrean pesan", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const { letters } = yield* Outside
      const contact = "surat@example.com"
      yield* client.account.requestCode({ payload: { contact } })
      const { code } = yield* client.sandbox.inbox({ payload: { contact } })
      const sent = (yield* Ref.get(letters)).filter(({ to }) => to === contact)
      assert.strictEqual(sent.length, 1)
      for (const part of [sent[0]?.subject, sent[0]?.text]) assert.include(part, code ?? "kosong")
      const sql = yield* Database
      assert.deepStrictEqual(yield* sql`select id from messages where order_code is null`, [])
    }))

  it.effect("kode yang gagal dikirim tidak dihitung dan bisa langsung diminta lagi", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const { lettersDown } = yield* Outside
      const contact = "gagal@example.com"
      yield* Ref.set(lettersDown, true)
      for (let i = 0; i <= accountRules.codesPerDay; i++) assert.strictEqual((yield* client.account.requestCode({ payload: { contact } }).pipe(Effect.flip))._tag, "CodeNotSent")
      assert.strictEqual((yield* client.sandbox.inbox({ payload: { contact } })).code, null)
      yield* Ref.set(lettersDown, false)
      yield* client.account.requestCode({ payload: { contact } })
      const { code } = yield* client.sandbox.inbox({ payload: { contact } })
      assert.strictEqual((yield* client.account.signIn({ payload: { contact, code: code ?? "" } })).contact, contact)
    }))

  it.effect("mendaftar menyimpan datanya, dan alamat yang dipakai masuk tidak bisa diganti lewat isian", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const accounts = yield* Accounts
      const inbox = yield* SandboxInbox
      const client = yield* makeClient
      const typed = { name: " Dimas Arya ", email: "orang-lain@example.com", whatsapp: "0813 5555 6666" }
      assert.strictEqual((yield* client.account.saveProfile({ payload: typed }).pipe(Effect.flip))._tag, "NotSignedIn")

      const contact = yield* accounts.requestCode("dimas@example.com")
      const { token } = yield* accounts.signIn(contact.value, (yield* inbox.read(contact.value)) ?? "")
      assert.deepStrictEqual(yield* accounts.whoIs(token), contact)
      assert.strictEqual(yield* accounts.profileOf(contact), null)
      yield* accounts.saveProfile(contact, typed)
      assert.deepStrictEqual(yield* accounts.profileOf(contact), { name: "Dimas Arya", email: "dimas@example.com", whatsapp: "6281355556666" })
      yield* accounts.saveProfile(contact, { ...typed, name: "Dimas Putra" })
      assert.strictEqual((yield* accounts.profileOf(contact))?.name, "Dimas Putra")
    }))

  it("menyatukan berbagai tulisan alamat yang sama", () => {
    for (const typed of ["0812 3456 7890", "+62 812-3456-7890", "6281234567890", "81234567890"]) assert.strictEqual(readContact(typed)?.value, "6281234567890")
    assert.strictEqual(readContact(" Rina@Example.com ")?.value, "rina@example.com")
    for (const typed of ["", "rina", "rina@", "0212345", "+1 415 555 0100"]) assert.strictEqual(readContact(typed), undefined)
  })
})
