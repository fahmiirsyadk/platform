import { type DeliveryMethod, type FleetRow, type IsoDate, type Job, type OperationsDay, type OperationsSummary, type OperationsTask, type OrderStatus, type Plan, type ProductKind, type Selection, addDays, movesOf, todayInJakarta, workFor } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"

const open: ReadonlyArray<OrderStatus> = ["paid", "preparing", "ready_for_pickup", "shipped", "with_customer", "active", "return_due", "return_in_transit", "overdue", "received", "damaged_or_lost", "issue_failed"]

interface Row {
  readonly code: string
  readonly kind: ProductKind
  readonly status: OrderStatus
  readonly total: number
  readonly createdAt: Date
  readonly units: ReadonlyArray<string>
  readonly detail: {
    readonly selection: Selection
    readonly plan: Plan
    readonly delivery: { readonly method: DeliveryMethod; readonly date?: IsoDate | undefined }
    readonly customer: { readonly name: string }
  }
}

const jobOf = (row: Row): Job => ({
  kind: row.kind,
  status: row.status,
  method: row.detail.delivery.method,
  pickup: row.detail.delivery.date,
  start: row.detail.selection.start,
  end: row.detail.selection.end,
  ordered: todayInJakarta(row.createdAt.getTime()),
})

export class Operations extends Context.Service<Operations, { readonly summary: Effect.Effect<OperationsSummary> }>()("@rent/api/modules/operations/Operations") {
  static readonly layer = Layer.effect(
    Operations,
    Effect.gen(function* () {
      const sql = yield* Database

      const summary = Effect.gen(function* () {
        const today = todayInJakarta(yield* Clock.currentTimeMillis)
        const rows = yield* sql<Row>`
          select o.code, o.kind, o.status, o.total, o.created_at, o.detail,
            array(select distinct r.unit_id from reservations r
              where r.order_code = o.code and (r.released_at is null or r.handed_at is not null) order by r.unit_id) as units
          from orders o
          where o.status = any(${open})`
        const fleet = yield* sql<FleetRow>`
          select t.tier, count(u.id) filter (where u.state = 'home')::int as home, count(u.id) filter (where u.state = 'out')::int as out,
            count(u.id) filter (where u.state = 'repair')::int as repair, count(u.id) filter (where u.state = 'lost')::int as lost
          from (values ('savvy'), ('plus'), ('ultra')) as t(tier)
          left join units u on u.tier = t.tier
          group by t.tier
          order by array_position(array['savvy', 'plus', 'ultra'], t.tier)`

        const tasks: Array<OperationsTask> = []
        const moves = new Map<IsoDate, { out: number; back: number }>()
        const count = (date: IsoDate, field: "out" | "back", quantity: number) => {
          const day = date < today ? today : date
          const entry = moves.get(day) ?? { out: 0, back: 0 }
          moves.set(day, { ...entry, [field]: entry[field] + quantity })
        }

        for (const row of rows) {
          const job = jobOf(row)
          const { selection, plan, delivery, customer } = row.detail
          const { out, back } = movesOf(job)
          if (out) count(out, "out", selection.quantity)
          if (back) count(back, "back", selection.quantity)

          const work = workFor(job)
          if (!work) continue
          tasks.push({
            code: row.code,
            destination: selection.destination,
            plan,
            ...(selection.start ? { start: selection.start } : {}),
            ...(selection.end ? { end: selection.end } : {}),
            total: row.total,
            status: row.status,
            customer: customer.name,
            createdAt: row.createdAt.getTime(),
            quantity: selection.quantity,
            delivery: delivery.method,
            work: work.work,
            due: work.due,
            units: row.units,
          })
        }

        const days: ReadonlyArray<OperationsDay> = Array.from({ length: 7 }, (_, i) => {
          const date = addDays(today, i)
          const entry = moves.get(date) ?? { out: 0, back: 0 }
          return { date, out: entry.out, back: entry.back }
        })

        tasks.sort((a, b) => (a.due === b.due ? a.createdAt - b.createdAt : a.due < b.due ? -1 : 1))
        return { today, days, fleet, tasks }
      }).pipe(Effect.orDie)

      return Operations.of({ summary })
    }),
  )
}
