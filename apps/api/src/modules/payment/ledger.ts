import { type RefundCause, RefundNotFound, type StaffRefund } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, type Fragment } from "../../db/index.ts"
import type { OpenedPayment } from "./gateway.ts"

export interface OpenPayment {
  readonly id: string
  readonly orderCode: string
  readonly transactionId: string | null
}

export class Ledger extends Context.Service<
  Ledger,
  {
    bill(orderCode: string, amount: number): Effect.Effect<string>
    opened(id: string, opened: OpenedPayment): Effect.Effect<void>
    unpaid(orderCode: string): Effect.Effect<ReadonlyArray<OpenPayment>>
    byTransaction(transactionId: string): Effect.Effect<OpenPayment | undefined>
    mayAsk(id: string): Effect.Effect<boolean>
    record(id: string, method: string | null): Effect.Effect<boolean>
    close(orderCode: string): Effect.Effect<void>
    holdDeposit(orderCode: string, amount: number): Effect.Effect<void>
    settleDeposit(orderCode: string, fee: number, charge: number): Effect.Effect<number | null>
    refund(orderCode: string, cause: RefundCause, amount: number, paymentId?: string): Effect.Effect<string | undefined>
    readonly waiting: Effect.Effect<ReadonlyArray<StaffRefund>>
    sent(id: string, by: string, proof: string): Effect.Effect<StaffRefund, RefundNotFound>
  }
>()("@rent/api/modules/payment/Ledger") {
  static readonly layer = Layer.effect(
    Ledger,
    Effect.gen(function* () {
      const sql = yield* Database
      const now = Effect.map(Clock.currentTimeMillis, (ms) => new Date(ms))
      const open = sql`select id, order_code, transaction_id from payments where recorded_at is null`

      const refunds = (where: Fragment) => sql<StaffRefund>`
        select r.id, r.order_code, r.cause, r.amount, o.refund_account as account,
          case when r.sent_at is not null then 'sent' when o.refund_account is null then 'needs_account' else 'ready' end as state,
          (extract(epoch from r.created_at) * 1000)::float8 as created_at, (extract(epoch from r.sent_at) * 1000)::float8 as sent_at
        from refunds r join orders o on o.code = r.order_code where ${where} order by r.created_at, r.id`

      return Ledger.of({
        bill: Effect.fn("Ledger.bill")(function* (orderCode: string, amount: number) {
          const id = crypto.randomUUID()
          yield* sql`insert into payments ${sql.insert({ id, orderCode, amount, createdAt: yield* now })}`
          return id
        }, Effect.orDie),

        opened: Effect.fn("Ledger.opened")((id: string, { transactionId, link, code }: OpenedPayment) =>
          Effect.orDie(sql`update payments set transaction_id = ${transactionId}, link = ${link}, code = ${code} where id = ${id} and transaction_id is null`),
        ),

        unpaid: (orderCode) => Effect.orDie(sql<OpenPayment>`${open} and order_code = ${orderCode} order by created_at`),

        byTransaction: (transactionId) => Effect.orDie(Effect.map(sql<OpenPayment>`select id, order_code, transaction_id from payments where transaction_id = ${transactionId}`, ([row]) => row)),

        mayAsk: Effect.fn("Ledger.mayAsk")(function* (id: string) {
          const at = yield* now
          const rows = yield* sql`
            update payments set asked_at = ${at}
            where id = ${id} and (asked_at is null or asked_at <= ${new Date(at.getTime() - 5000)}) returning id`
          return rows.length > 0
        }, Effect.orDie),

        record: Effect.fn("Ledger.record")(function* (id: string, method: string | null) {
          const rows = yield* sql`update payments set recorded_at = ${yield* now}, method = ${method} where id = ${id} and recorded_at is null returning id`
          return rows.length > 0
        }, Effect.orDie),

        close: Effect.fn("Ledger.close")(function* (orderCode: string) {
          yield* sql`update payments set closed_at = ${yield* now} where order_code = ${orderCode} and closed_at is null and recorded_at is null`
        }, Effect.orDie),

        holdDeposit: Effect.fn("Ledger.holdDeposit")((orderCode: string, amount: number) =>
          amount > 0 ? Effect.orDie(Effect.asVoid(sql`insert into deposits (order_code, state, amount) values (${orderCode}, 'held', ${amount})`)) : Effect.void,
        ),

        settleDeposit: Effect.fn("Ledger.settleDeposit")(function* (orderCode: string, fee: number, charge: number) {
          const [row] = yield* sql<{ readonly back: number }>`
            update deposits set fee = ${fee}, charge = ${charge}, state = case when amount > ${fee + charge} then 'refunding' else 'forfeited' end
            where order_code = ${orderCode} and state = 'held' returning greatest(amount - fee - charge, 0) as back`
          return row?.back ?? null
        }, Effect.orDie),

        refund: Effect.fn("Ledger.refund")(function* (orderCode: string, cause: RefundCause, amount: number, paymentId?: string) {
          if (amount <= 0) return undefined
          const [row] = yield* sql<{ readonly id: string }>`
            insert into refunds ${sql.insert({ id: crypto.randomUUID(), orderCode, cause, paymentId: paymentId ?? null, amount, createdAt: yield* now })}
            on conflict do nothing returning id`
          return row?.id
        }, Effect.orDie),

        waiting: Effect.orDie(refunds(sql`r.sent_at is null`)),

        sent: Effect.fn("Ledger.sent")(function* (id: string, by: string, proof: string) {
          const [row] = yield* Effect.orDie(sql<{ readonly orderCode: string; readonly cause: RefundCause }>`
            update refunds r set sent_at = ${yield* now}, sent_by = ${by}, proof = ${proof}
            from orders o where o.code = r.order_code and r.id::text = ${id} and r.sent_at is null and o.refund_account is not null
            returning r.order_code, r.cause`)
          if (!row) return yield* new RefundNotFound()
          if (row.cause === "deposit" || row.cause === "cancelled") yield* Effect.orDie(sql`update deposits set state = 'refunded' where order_code = ${row.orderCode} and state = 'refunding'`)
          const [done] = yield* Effect.orDie(refunds(sql`r.id::text = ${id}`))
          return done ?? (yield* new RefundNotFound())
        }),
      })
    }),
  )
}
