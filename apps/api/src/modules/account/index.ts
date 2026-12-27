import { CodeInvalid, CodeNotSent, CodeTooSoon, type Contact, ContactInvalid, type Customer, type Language, accountRules, readContact, todayInJakarta } from "@rent/domain"
import { createHash } from "node:crypto"
import { Clock, Context, Effect, Layer, Ref } from "effect"
import { Database } from "../../db/index.ts"

export class CodeSender extends Context.Service<
  CodeSender,
  { send(contact: Contact, code: string, language: Language): Effect.Effect<void, CodeNotSent> }
>()("@rent/api/modules/account/CodeSender") {}

export class SandboxInbox extends Context.Service<
  SandboxInbox,
  { keep(contact: Contact, code: string): Effect.Effect<void>; read(contact: string): Effect.Effect<string | null> }
>()("@rent/api/modules/account/SandboxInbox") {
  static readonly layer = (sandbox: boolean) =>
    Layer.effect(
      SandboxInbox,
      Effect.map(Ref.make<ReadonlyMap<string, string>>(new Map()), (inbox) =>
        SandboxInbox.of({
          keep: ({ value }, code) => (sandbox ? Ref.update(inbox, (all) => new Map(all).set(value, code)) : Effect.void),
          read: (typed) => Effect.map(Ref.get(inbox), (all) => all.get(readContact(typed)?.value ?? "") ?? null),
        }),
      ),
    )
}

const DAY_MS = 86_400_000
const WIB_MS = 7 * 3_600_000

const newCode = Effect.sync(() => {
  const { codeLength } = accountRules
  const [n = 0] = crypto.getRandomValues(new Uint32Array(1))
  return String(n % 10 ** codeLength).padStart(codeLength, "0")
})

const newToken = Effect.sync(() => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join(""))

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")
const codeHash = (contact: Contact, code: string) => sha256(`${contact.value}:${code}`)

const nextMidnightWib = (now: number) => (Math.floor((now + WIB_MS) / DAY_MS) + 1) * DAY_MS - WIB_MS

export class Accounts extends Context.Service<
  Accounts,
  {
    requestCode(contact: string, language?: Language): Effect.Effect<Contact, ContactInvalid | CodeTooSoon | CodeNotSent>
    signIn(contact: string, code: string): Effect.Effect<{ readonly token: string; readonly contact: Contact }, ContactInvalid | CodeInvalid>
    whoIs(token: string | undefined): Effect.Effect<Contact | null>
    signOut(token: string | undefined): Effect.Effect<void>
    profileOf(contact: Contact): Effect.Effect<Customer | null>
    saveProfile(contact: Contact, customer: Customer): Effect.Effect<void>
  }
>()("@rent/api/modules/account/Accounts") {
  static readonly layerNoDeps = Layer.effect(
    Accounts,
    Effect.gen(function* () {
      const sender = yield* CodeSender
      const inbox = yield* SandboxInbox
      const sql = yield* Database

      const read = Effect.fnUntraced(function* (typed: string) {
        return readContact(typed) ?? (yield* new ContactInvalid())
      })

      return Accounts.of({
        requestCode: Effect.fn("Accounts.requestCode")(function* (typed: string, language: Language = "id") {
          const contact = yield* read(typed)
          const now = yield* Clock.currentTimeMillis
          const code = yield* newCode
          const { resendSeconds, codesPerDay, codeTries } = accountRules
          const written = yield* Effect.orDie(sql<{ readonly sentToday: number }>`
            insert into sign_in_codes (contact, channel, code_hash, sent_at, tries_left, day, sent_today)
            values (${contact.value}, ${contact.channel}, ${codeHash(contact, code)}, ${new Date(now)}, ${codeTries}, ${todayInJakarta(now)}, 1)
            on conflict (contact) do update set
              channel = excluded.channel,
              code_hash = excluded.code_hash,
              sent_at = excluded.sent_at,
              tries_left = excluded.tries_left,
              sent_today = case when sign_in_codes.day = excluded.day then sign_in_codes.sent_today + 1 else 1 end,
              day = excluded.day
            where sign_in_codes.sent_at <= ${new Date(now - resendSeconds * 1000)}
              and (sign_in_codes.day <> excluded.day or sign_in_codes.sent_today < ${codesPerDay})
            returning sent_today`)
          if (written.length === 0) {
            const [last] = yield* Effect.orDie(sql<{ readonly sentAt: Date; readonly day: string; readonly sentToday: number }>`
              select sent_at, day, sent_today from sign_in_codes where contact = ${contact.value}`)
            const waitMs = last ? last.sentAt.getTime() + resendSeconds * 1000 - now : 0
            if (waitMs > 0) return yield* new CodeTooSoon({ seconds: Math.ceil(waitMs / 1000) })
            return yield* new CodeTooSoon({ seconds: Math.ceil((nextMidnightWib(now) - now) / 1000) })
          }
          yield* sender.send(contact, code, language).pipe(
            Effect.tapError(() => Effect.orDie(sql`update sign_in_codes set code_hash = '', tries_left = 0, sent_at = ${new Date(0)}, sent_today = sent_today - 1 where contact = ${contact.value} and code_hash = ${codeHash(contact, code)}`)),
          )
          yield* inbox.keep(contact, code)
          return contact
        }),

        signIn: Effect.fn("Accounts.signIn")(function* (typed: string, code: string) {
          const contact = yield* read(typed)
          const now = yield* Clock.currentTimeMillis
          const hash = codeHash(contact, code)
          const cutoff = new Date(now - accountRules.codeMinutes * 60_000)
          const token = yield* newToken
          const [signed] = yield* Effect.orDie(sql<{ readonly contact: string }>`
            with used as (
              update sign_in_codes set code_hash = '', tries_left = 0
              where contact = ${contact.value} and code_hash = ${hash} and tries_left > 0 and sent_at >= ${cutoff}
              returning contact, channel
            )
            insert into sessions (token_hash, contact, channel, expires_at)
            select ${sha256(token)}, contact, channel, ${new Date(now + accountRules.sessionDays * DAY_MS)} from used
            returning contact`)
          if (signed) return { token, contact }
          const [wrong] = yield* Effect.orDie(sql<{ readonly triesLeft: number }>`
            update sign_in_codes set tries_left = tries_left - 1
            where contact = ${contact.value} and code_hash <> ${hash} and tries_left > 0 and sent_at >= ${cutoff}
            returning tries_left`)
          return yield* new CodeInvalid({ left: wrong?.triesLeft ?? 0 })
        }),

        whoIs: Effect.fn("Accounts.whoIs")(function* (token: string | undefined) {
          if (!token) return null
          const now = yield* Clock.currentTimeMillis
          const [row] = yield* Effect.orDie(sql<{ readonly contact: string; readonly channel: Contact["channel"] }>`
            select contact, channel from sessions where token_hash = ${sha256(token)} and expires_at > ${new Date(now)}`)
          return row ? { channel: row.channel, value: row.contact } : null
        }),

        signOut: Effect.fn("Accounts.signOut")(function* (token: string | undefined) {
          if (!token) return
          yield* Effect.orDie(sql`delete from sessions where token_hash = ${sha256(token)}`)
        }),

        profileOf: Effect.fn("Accounts.profileOf")(function* ({ value }: Contact) {
          const [row] = yield* Effect.orDie(sql<Customer>`select name, email, whatsapp from accounts where contact = ${value}`)
          return row ?? null
        }),

        saveProfile: Effect.fn("Accounts.saveProfile")(function* ({ channel, value }: Contact, customer: Customer) {
          const email = channel === "email" ? value : customer.email.trim().toLowerCase()
          const whatsapp = channel === "whatsapp" ? value : (readContact(customer.whatsapp)?.value ?? customer.whatsapp)
          const at = new Date(yield* Clock.currentTimeMillis)
          yield* Effect.orDie(sql`
            insert into accounts (contact, name, email, whatsapp, created_at, updated_at) values (${value}, ${customer.name.trim()}, ${email}, ${whatsapp}, ${at}, ${at})
            on conflict (contact) do update set name = excluded.name, email = excluded.email, whatsapp = excluded.whatsapp, updated_at = excluded.updated_at`)
        }),
      })
    }),
  )
}
