import type { OutgoingMessage } from "@rent/api-contract"
import { type ContactChannel, type MessageBoard, MessageNotFailed, type MessageTemplate, type Order, type OrderStatus, type PendingMessage, messageChannels, messageOnlyWhile } from "@rent/domain"
import { Clock, Context, Data, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"
import { type ComposeOptions, type Composed, compose } from "./content.ts"

export { composeAlert, composeCode } from "./content.ts"

interface NewMessage {
  readonly template: MessageTemplate
  readonly orderCode: string
  readonly key?: string
  readonly quote?: string
  readonly sendAfter?: number
}

export class MessageOrders extends Context.Service<
  MessageOrders,
  { find(code: string): Effect.Effect<Order | null> }
>()("@rent/api/modules/notification/MessageOrders") {}

export class DeliveryFailed extends Data.TaggedError("DeliveryFailed")<{ readonly reason: string }> {}

export class Deliverer extends Context.Service<
  Deliverer,
  { deliver(message: OutgoingMessage): Effect.Effect<"sent" | "accepted", DeliveryFailed> }
>()("@rent/api/modules/notification/Deliverer") {}

export class DirectMail extends Context.Service<
  DirectMail,
  { send(channel: ContactChannel, letter: Composed): Effect.Effect<void, DeliveryFailed> }
>()("@rent/api/modules/notification/DirectMail") {}

export class Notifications extends Context.Service<
  Notifications,
  {
    write(message: NewMessage): Effect.Effect<void>
    open(id: string): Effect.Effect<OutgoingMessage | null>
    sent(id: string): Effect.Effect<void>
    failed(id: string): Effect.Effect<void>
    readonly board: Effect.Effect<MessageBoard>
    resend(id: string): Effect.Effect<Pick<PendingMessage, "orderCode" | "template" | "channel">, MessageNotFailed>
    readonly dispatch: Effect.Effect<number>
  }
>()("@rent/api/modules/notification/Notifications") {
  static readonly layer = (settings: ComposeOptions) =>
    Layer.effect(
      Notifications,
      Effect.gen(function* () {
        const sql = yield* Database
        const orders = yield* MessageOrders
        const deliverer = yield* Deliverer
        const now = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms))

        const maxAttempts = 8
        const staleMs = 2 * 60_000
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

        interface Row {
          readonly id: string
          readonly orderCode: string
          readonly template: MessageTemplate
          readonly channel: ContactChannel
          readonly state: string
          readonly attempts: number
          readonly quote: string | null
        }

        const stillUseful = (template: MessageTemplate, order: Order): boolean => {
          const allowed: ReadonlyArray<OrderStatus> | undefined = messageOnlyWhile[template]
          return allowed === undefined || allowed.includes(order.status)
        }

        const settle = (id: string, state: "sent" | "skipped") =>
          Effect.flatMap(now, (at) =>
            Effect.orDie(sql`update messages set state = ${state}, done_at = ${at}::timestamptz, claimed_at = null where id = ${id} and state in ('queued', 'sending')`),
          )

        const retry = (id: string) =>
          Effect.flatMap(now, (at) =>
            Effect.orDie(sql`update messages set
              state = case when attempts >= ${maxAttempts} then 'failed' else 'queued' end,
              send_after = ${at}::timestamptz + make_interval(mins => power(2, attempts - 1)::int),
              done_at = case when attempts >= ${maxAttempts} then ${at}::timestamptz else null end,
              claimed_at = null
              where id = ${id} and state = 'sending'`),
          )

        const pending = (id: string) =>
          Effect.map(
            Effect.orDie(sql<Row>`select id, order_code, template, channel, state, attempts, quote from messages where id = ${id}`),
            (rows) => rows[0],
          )

        const deliverOne = Effect.fn("Notifications.deliver")(function* (row: Row) {
          const order = yield* orders.find(row.orderCode)
          if (order === null || !stillUseful(row.template, order)) {
            yield* settle(row.id, "skipped")
            return
          }
          const message: OutgoingMessage = { id: row.id, template: row.template, channel: row.channel, ...compose(row.template, row.channel, order, settings, row.quote) }
          yield* deliverer.deliver(message).pipe(
            Effect.matchEffect({
              onFailure: () => retry(row.id),
              onSuccess: (outcome) => (outcome === "sent" ? settle(row.id, "sent") : Effect.void),
            }),
          )
        })

        return Notifications.of({
          write: Effect.fn("Notifications.write")(function* (message: NewMessage) {
            const at = yield* now
            const dedupe = message.key === undefined ? message.orderCode : `${message.orderCode}:${message.key}`
            const sendAfter = message.sendAfter === undefined ? at : new Date(message.sendAfter)
            for (const channel of messageChannels[message.template]) {
              yield* Effect.orDie(sql`insert into messages (id, order_code, template, channel, dedupe_key, state, send_after, attempts, quote)
                values (${crypto.randomUUID()}, ${message.orderCode}, ${message.template}, ${channel}, ${dedupe}, 'queued', ${sendAfter}::timestamptz, 0, ${message.quote ?? null})
                on conflict do nothing`)
            }
          }),

          open: Effect.fn("Notifications.open")(function* (id: string) {
            if (!uuid.test(id)) return null
            const row = yield* pending(id)
            if (row === undefined || (row.state !== "queued" && row.state !== "sending")) return null
            const order = yield* orders.find(row.orderCode)
            if (order === null || !stillUseful(row.template, order)) {
              yield* settle(id, "skipped")
              return null
            }
            return { id, template: row.template, channel: row.channel, ...compose(row.template, row.channel, order, settings, row.quote) }
          }),

          sent: Effect.fn("Notifications.sent")(function* (id: string) {
            if (!uuid.test(id)) return
            yield* settle(id, "sent")
          }),

          failed: Effect.fn("Notifications.failed")(function* (id: string) {
            if (!uuid.test(id)) return
            yield* retry(id)
          }),

          board: Effect.gen(function* () {
            const at = yield* now
            const week = new Date(at.getTime() - 7 * 24 * 60 * 60_000)
            const [counts] = yield* sql<Omit<MessageBoard, "pending">>`
              select
                count(*) filter (where state = 'sent' and done_at >= ${week}::timestamptz)::int as sent,
                count(*) filter (where state = 'sending' or (state = 'queued' and (attempts > 0 or send_after <= ${at}::timestamptz)))::int as waiting,
                count(*) filter (where state = 'queued' and attempts = 0 and send_after > ${at}::timestamptz)::int as scheduled,
                count(*) filter (where state = 'failed')::int as failed
              from messages`
            const pending = yield* sql<Omit<PendingMessage, "sendAfter"> & { readonly sendAfter: Date }>`
              select id, order_code, template, channel, state, attempts, send_after from messages
              where state in ('queued', 'sending', 'failed') order by state = 'failed' desc, send_after limit 200`
            if (!counts) return yield* Effect.die("hitungan pesan kosong")
            return { ...counts, pending: pending.map((row) => ({ ...row, sendAfter: row.sendAfter.getTime() })) }
          }).pipe(Effect.orDie, Effect.withSpan("Notifications.board")),

          resend: Effect.fn("Notifications.resend")(function* (id: string) {
            const at = yield* now
            const [changed] = uuid.test(id)
              ? yield* Effect.orDie(sql<Pick<PendingMessage, "orderCode" | "template" | "channel">>`update messages set state = 'queued', attempts = 0, send_after = ${at}::timestamptz, done_at = null, claimed_at = null where id = ${id} and state = 'failed' returning order_code, template, channel`)
              : []
            return changed ?? (yield* new MessageNotFailed())
          }),

          dispatch: Effect.gen(function* () {
            const at = yield* now
            const stale = new Date(at.getTime() - staleMs)
            const claimed = yield* Effect.orDie(sql<Row>`
              update messages set
                state = case when attempts >= ${maxAttempts} then 'failed' else 'sending' end,
                attempts = attempts + 1,
                claimed_at = ${at}::timestamptz,
                done_at = case when attempts >= ${maxAttempts} then ${at}::timestamptz else null end
              where id in (
                select id from messages
                where (state = 'queued' and send_after <= ${at}::timestamptz)
                   or (state = 'sending' and claimed_at < ${stale}::timestamptz)
                order by send_after
                limit 20
                for update skip locked
              )
              returning id, order_code, template, channel, state, attempts, quote`).pipe(Effect.withTracerEnabled(false))
            yield* Effect.forEach(
              claimed.filter((row) => row.state === "sending"),
              (row) => deliverOne(row).pipe(Effect.catchCause((cause) => Effect.logWarning(`Pesan ${row.template} belum terkirim`, cause))),
              { discard: true, concurrency: 5 },
            )
            return claimed.length
          }),
        })
      }),
    )
}
