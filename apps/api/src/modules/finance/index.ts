import { type FinanceDay, type FinanceEntry, type FinanceInvoice, type FinancePeriod, type FinanceRange, type FinanceSummary, addDays, todayInJakarta } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"

const midnight = (date: string) => new Date(`${date}T00:00:00+07:00`)

export class Finance extends Context.Service<
  Finance,
  {
    summary(range: FinanceRange): Effect.Effect<FinanceSummary>
    invoices(range: FinanceRange): Effect.Effect<ReadonlyArray<FinanceInvoice>>
    entries(period: FinancePeriod): Effect.Effect<ReadonlyArray<FinanceEntry>>
  }
>()("@rent/api/modules/finance/Finance") {
  static readonly layer = Layer.effect(
    Finance,
    Effect.gen(function* () {
      const sql = yield* Database

      const period = Effect.fnUntraced(function* (range: FinanceRange) {
        const to = todayInJakarta(yield* Clock.currentTimeMillis)
        const from = addDays(to, 1 - Number(range))
        return { from, to, before: addDays(from, -Number(range)) }
      })

      return Finance.of({
        summary: Effect.fn("Finance.summary")(function* (range: FinanceRange) {
          const { from, to, before } = yield* period(range)
          const days = yield* sql<FinanceDay>`
            select to_char(d.day, 'YYYY-MM-DD') as date, coalesce(i.orders, 0) as orders, coalesce(i.amount, 0) as invoiced, coalesce(c.amount, 0) as credited
            from generate_series(${from}::date, ${to}::date, interval '1 day') as d(day)
            left join (
              select (issued_at at time zone 'Asia/Jakarta')::date as day, count(*)::int as orders, sum((body->>'charge')::int)::int as amount
              from invoices where issued_at >= ${midnight(from)} group by 1
            ) i on i.day = d.day::date
            left join (
              select (issued_at at time zone 'Asia/Jakarta')::date as day, sum(amount)::int as amount
              from credit_notes where issued_at >= ${midnight(from)} group by 1
            ) c on c.day = d.day::date
            order by d.day`
          const [rest] = yield* sql<Record<"orders" | "sales" | "readyCount" | "readyAmount" | "waitingCount" | "waitingAmount" | "heldCount" | "heldAmount", number>>`
            with open_refunds as (
              select r.amount, o.refund_account is not null as ready from refunds r join orders o on o.code = r.order_code where r.sent_at is null
            )
            select
              (select count(*) from invoices where issued_at >= ${midnight(before)} and issued_at < ${midnight(from)})::int as orders,
              ((select coalesce(sum((body->>'charge')::int), 0) from invoices where issued_at >= ${midnight(before)} and issued_at < ${midnight(from)})
                - (select coalesce(sum(amount), 0) from credit_notes where issued_at >= ${midnight(before)} and issued_at < ${midnight(from)}))::int as sales,
              (select count(*) from open_refunds where ready)::int as ready_count,
              (select coalesce(sum(amount), 0) from open_refunds where ready)::int as ready_amount,
              (select count(*) from open_refunds where not ready)::int as waiting_count,
              (select coalesce(sum(amount), 0) from open_refunds where not ready)::int as waiting_amount,
              (select count(*) from deposits where state = 'held')::int as held_count,
              (select coalesce(sum(amount), 0) from deposits where state = 'held')::int as held_amount`
          if (!rest) return yield* Effect.die("ringkasan kosong")
          return {
            days,
            before: { orders: rest.orders, sales: rest.sales },
            refundsReady: { count: rest.readyCount, amount: rest.readyAmount },
            refundsWaiting: { count: rest.waitingCount, amount: rest.waitingAmount },
            depositsHeld: { count: rest.heldCount, amount: rest.heldAmount },
          }
        }, Effect.orDie),

        invoices: Effect.fn("Finance.invoices")(function* (range: FinanceRange) {
          const { from } = yield* period(range)
          const rows = yield* sql<Omit<FinanceInvoice, "issuedAt"> & { readonly issuedAt: Date }>`
            select i.number, i.order_code, i.issued_at, i.body->'customer'->>'name' as customer, o.kind,
              (i.body->>'charge')::int as charge, (i.body->>'deposit')::int as deposit,
              coalesce((select sum(amount) from credit_notes c where c.invoice_number = i.number), 0)::int as credited
            from invoices i join orders o on o.code = i.order_code
            where i.issued_at >= ${midnight(from)}
            order by i.issued_at desc, i.number desc`
          return rows.map((row) => ({ ...row, issuedAt: row.issuedAt.getTime() }))
        }, Effect.orDie),

        entries: Effect.fn("Finance.entries")(function* ({ from, to }: FinancePeriod) {
          return yield* sql<FinanceEntry>`
            with moved (at, kind, number, order_code, sales, deposit, kept, received, sent) as (
              select issued_at, 'payment', number, order_code, (body->>'charge')::int, (body->>'deposit')::int, 0, (body->>'total')::int, 0 from invoices
              union all
              select p.recorded_at, 'extra_payment', null, p.order_code, 0, 0, 0, p.amount, 0
              from payments p where p.recorded_at is not null and exists (select 1 from refunds r where r.payment_id = p.id)
              union all
              select c.issued_at, 'credit_note', c.number, i.order_code, -c.amount, 0, 0, 0, 0 from credit_notes c join invoices i on i.number = c.invoice_number
              union all
              select e.at, 'deposit_kept', null, d.order_code, 0, 0, least(d.amount, d.fee + d.charge), 0, 0
              from deposits d join order_events e on e.order_code = d.order_code and e.status = 'closed' where d.fee + d.charge > 0
              union all
              select sent_at, 'refund', null, order_code, 0, 0, 0, 0, amount from refunds where sent_at is not null
            )
            select to_char(m.at at time zone 'Asia/Jakarta', 'YYYY-MM-DD') as date, to_char(m.at at time zone 'Asia/Jakarta', 'HH24:MI') as time,
              m.kind, m.number, m.order_code, o.kind as product, m.sales, m.deposit, m.kept, m.received, m.sent
            from moved m join orders o on o.code = m.order_code
            where m.at >= ${midnight(from)} and m.at < ${midnight(addDays(to, 1))}
            order by m.at, m.number nulls last, m.order_code`
        }, Effect.orDie),
      })
    }),
  )
}
