import { InvalidTransition, type Order, type OrderNotFound, type Selection, type UnitNotHome, canTransition } from "@rent/domain"
import { Clock, Context, Data, Effect, Layer, Ref } from "effect"
import { Database, inTransaction } from "../../db/index.ts"
import { Inventory } from "../inventory/index.ts"
import { Notifications } from "../notification/index.ts"
import { OrderStore, Ordering } from "../ordering/index.ts"

export class EsimUnavailable extends Data.TaggedError("EsimUnavailable")<{ readonly reason: string }> {}

export class EsimProvider extends Context.Service<
  EsimProvider,
  {
    find(reference: string): Effect.Effect<string | null, EsimUnavailable>
    issue(reference: string, planId: string): Effect.Effect<string, EsimUnavailable>
    revoke(reference: string): Effect.Effect<void, EsimUnavailable>
  }
>()("@rent/api/modules/fulfillment/EsimProvider") {}

export const SandboxEsimLayer = Layer.effect(
  EsimProvider,
  Effect.gen(function* () {
    const made = yield* Ref.make<ReadonlyMap<string, string>>(new Map())
    return EsimProvider.of({
      find: (reference) => Effect.map(Ref.get(made), (all) => all.get(reference) ?? null),
      issue: (reference) => Ref.modify(made, (all) => [`SIMULASI ESIM ${reference}`, new Map(all).set(reference, `SIMULASI ESIM ${reference}`)] as const),
      revoke: (reference) => Ref.update(made, (all) => new Map([...all].filter(([key]) => key !== reference))),
    })
  }),
)

const LEASE = 30_000
const TRIES = 3

const referencesOf = (code: string, { quantity }: Selection): ReadonlyArray<string> => Array.from({ length: quantity }, (_, at) => `${code}-${at + 1}`)

export class Fulfillment extends Context.Service<
  Fulfillment,
  {
    prepare(code: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    ship(code: string, receipt: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition | UnitNotHome>
    ready(code: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition | UnitNotHome>
    handover(code: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    issue(code: string, by: string): Effect.Effect<Order, OrderNotFound>
    readonly issueDue: Effect.Effect<number>
    giveUpEsim(code: string, by: string, note: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
  }
>()("@rent/api/modules/fulfillment/Fulfillment") {
  static readonly layerNoDeps = Layer.effect(
    Fulfillment,
    Effect.gen(function* () {
      const sql = yield* Database
      const transaction = inTransaction(sql)
      const store = yield* OrderStore
      const ordering = yield* Ordering
      const inventory = yield* Inventory
      const messages = yield* Notifications
      const provider = yield* EsimProvider

      const issue = Effect.fn("Fulfillment.issue")(function* (code: string, by: string) {
        const now = new Date(yield* Clock.currentTimeMillis)
        const attempt = yield* transaction(
          Effect.gen(function* () {
            const order = yield* store.lock(code)
            if (order.kind !== "esim" || (order.status !== "paid" && order.status !== "issue_failed")) return undefined
            const [row] = yield* Effect.orDie(sql<{ readonly attempts: number }>`
              insert into esim_profiles (order_code, state, attempts, updated_at) values (${code}, 'requested', 1, ${now})
              on conflict (order_code) do update set attempts = esim_profiles.attempts + 1, updated_at = ${now}
              where esim_profiles.state = 'requested' and esim_profiles.updated_at <= ${new Date(now.getTime() - LEASE)} returning attempts`)
            return row ? { attempts: row.attempts, planId: order.plan.id, references: referencesOf(code, order.selection) } : undefined
          }),
        )
        if (!attempt) return yield* store.find(code)

        const answers = yield* Effect.forEach(
          attempt.references,
          (reference) =>
            provider.find(reference).pipe(
              Effect.flatMap((found) => (found === null ? provider.issue(reference, attempt.planId) : Effect.succeed(found))),
              Effect.timeout("20 seconds"),
              Effect.tapError((error) => Effect.logWarning(`eSIM ${reference} belum terbit, percobaan ${attempt.attempts}`, error)),
              Effect.orElseSucceed(() => null),
            ),
          { concurrency: "unbounded" },
        )
        const qrs = answers.filter((qr) => qr !== null)
        yield* transaction(
          Effect.gen(function* () {
            const order = yield* store.lock(code)
            if (order.status !== "paid" && order.status !== "issue_failed") return
            if (qrs.length === attempt.references.length) {
              yield* Effect.orDie(sql`update esim_profiles set state = 'ready', qrs = ${sql.json(qrs)} where order_code = ${code}`)
              yield* Effect.orDie(store.move(order, "issued", by))
              yield* messages.write({ template: "esim_issued", orderCode: code })
            } else if (attempt.attempts >= TRIES && order.status === "paid") {
              yield* Effect.orDie(store.move(order, "issue_failed", by))
              yield* messages.write({ template: "issue_failed", orderCode: code })
              yield* messages.write({ template: "staff_issue_failed", orderCode: code })
            }
          }),
        )
        return yield* store.find(code)
      })

      return Fulfillment.of({
        prepare: Effect.fn("Fulfillment.prepare")(function* (code: string, by: string) {
          yield* transaction(Effect.flatMap(store.lock(code), (order) => store.move(order, "preparing", by)))
          return yield* store.find(code)
        }),

        ship: Effect.fn("Fulfillment.ship")(function* (code: string, receipt: string, by: string) {
          const clean = receipt.trim()
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              if (order.delivery.method !== "courier") return yield* new InvalidTransition({ from: order.status, to: "shipped" })
              yield* store.move(order, "shipped", by, clean)
              yield* inventory.handOut(code)
              yield* Effect.orDie(sql`update orders set shipment = ${clean} where code = ${code}`)
              yield* messages.write({ template: "shipped", orderCode: code })
            }),
          )
          return yield* store.find(code)
        }),

        ready: Effect.fn("Fulfillment.ready")(function* (code: string, by: string) {
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              if (order.delivery.method !== "booth" && order.delivery.method !== "office") return yield* new InvalidTransition({ from: order.status, to: "ready_for_pickup" })
              yield* store.move(order, "ready_for_pickup", by)
              yield* inventory.handOut(code)
              yield* messages.write({ template: "ready_for_pickup", orderCode: code })
            }),
          )
          return yield* store.find(code)
        }),

        handover: Effect.fn("Fulfillment.handover")(function* (code: string, by: string) {
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              yield* store.move(order, order.kind === "wifi" ? "with_customer" : "closed", by)
            }),
          )
          return yield* store.find(code)
        }),

        issue,

        issueDue: Effect.gen(function* () {
          const due = new Date((yield* Clock.currentTimeMillis) - LEASE)
          const rows = yield* Effect.orDie(sql<{ readonly code: string }>`
            select o.code from orders o left join esim_profiles p on p.order_code = o.code
            where o.kind = 'esim' and o.status = 'paid' and (p.order_code is null or p.updated_at <= ${due}) order by o.created_at limit 20`).pipe(Effect.withTracerEnabled(false))
          yield* Effect.forEach(rows, ({ code }) => Effect.catchCause(issue(code, "sistem"), (cause) => Effect.logWarning(`eSIM ${code}`, cause)), { discard: true, concurrency: 4 })
          return rows.length
        }),

        giveUpEsim: Effect.fn("Fulfillment.giveUpEsim")(function* (code: string, by: string, note: string) {
          const { plan, status, selection } = yield* store.find(code)
          if (!canTransition(plan.kind, status, "cancelled")) return yield* new InvalidTransition({ from: status, to: "cancelled" })
          yield* Effect.orDie(Effect.forEach(referencesOf(code, selection), provider.revoke, { discard: true }))
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.move(yield* store.lock(code), "cancelled", by, note)
              yield* Effect.orDie(sql`update esim_profiles set state = 'revoked' where order_code = ${code}`)
              yield* ordering.refundInFull(order, "esim_failed")
            }),
          )
          return yield* store.find(code)
        }),
      })
    }),
  )
}
