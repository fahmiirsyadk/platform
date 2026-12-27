import {
  type InvalidTransition,
  type IsoDate,
  type Order,
  type OrderNotFound,
  type OrderStatus,
  addDays,
  lateFee,
  rentalRules,
  returnDeadline,
  todayInJakarta,
} from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, inTransaction } from "../../db/index.ts"
import { Inventory } from "../inventory/index.ts"
import { Notifications } from "../notification/index.ts"
import { type OrderRow, OrderStore, Ordering } from "../ordering/index.ts"
import { Ledger } from "../payment/index.ts"

const morning = (date: IsoDate): number => Date.parse(`${date}T09:00:00+07:00`)

export class Rental extends Context.Service<
  Rental,
  {
    submitReturn(code: string, receipt: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    receive(code: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    rejectReturn(code: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    inspect(code: string, charge: number, note: string, by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    jump(code: string, to: "active" | "return_due", by: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    readonly nightly: Effect.Effect<void>
  }
>()("@rent/api/modules/rental/Rental") {
  static readonly layerNoDeps = Layer.effect(
    Rental,
    Effect.gen(function* () {
      const sql = yield* Database
      const transaction = inTransaction(sql)
      const store = yield* OrderStore
      const ordering = yield* Ordering
      const inventory = yield* Inventory
      const ledger = yield* Ledger
      const messages = yield* Notifications
      const currentDay = Effect.map(Clock.currentTimeMillis, todayInJakarta)

      const eachDue = Effect.fnUntraced(function* (status: OrderStatus, due: (order: OrderRow) => boolean, work: (order: OrderRow) => Effect.Effect<unknown, InvalidTransition>) {
        const rows = yield* Effect.orDie(sql<{ readonly code: string }>`select code from orders where kind = 'wifi' and status = ${status}`)
        yield* Effect.forEach(
          rows,
          ({ code }) =>
            transaction(Effect.flatMap(store.lock(code), (order) => (order.status === status && due(order) ? work(order) : Effect.void))).pipe(
              Effect.catchCause((cause) => Effect.logWarning(`Sewa ${code} belum bisa dipindahkan`, cause)),
            ),
          { discard: true, concurrency: 4 },
        )
      })

      return Rental.of({
        submitReturn: Effect.fn("Rental.submitReturn")(function* (code: string, receipt: string) {
          const clean = receipt.trim()
          const today = yield* currentDay
          yield* transaction(
            Effect.gen(function* () {
              yield* store.move(yield* store.lock(code), "return_in_transit", "pelanggan", clean)
              yield* Effect.orDie(sql`update orders set return_receipt = ${clean}, return_date = ${today}::date where code = ${code}`)
            }),
          )
          return yield* store.find(code)
        }),

        receive: Effect.fn("Rental.receive")(function* (code: string, by: string) {
          const today = yield* currentDay
          yield* transaction(
            Effect.gen(function* () {
              yield* store.move(yield* store.lock(code), "received", by)
              yield* Effect.orDie(sql`update orders set return_date = coalesce(return_date, ${today}::date) where code = ${code}`)
              yield* messages.write({ template: "return_received", orderCode: code })
            }),
          )
          return yield* store.find(code)
        }),

        rejectReturn: Effect.fn("Rental.rejectReturn")(function* (code: string, by: string) {
          yield* transaction(
            Effect.gen(function* () {
              yield* store.move(yield* store.lock(code), "overdue", by)
              yield* Effect.orDie(sql`update orders set return_receipt = null, return_date = null where code = ${code}`)
            }),
          )
          return yield* store.find(code)
        }),

        inspect: Effect.fn("Rental.inspect")(function* (code: string, charge: number, note: string, by: string) {
          const today = yield* currentDay
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              const damaged = Math.max(charge, 0)
              const broken = order.status === "received" && damaged > 0 ? yield* store.move(order, "damaged_or_lost", by, note) : order
              yield* store.move(broken, "closed", by, note)
              const { end } = order.selection
              const back = yield* ledger.settleDeposit(code, end ? lateFee(end, order.returnDate ?? today) : 0, damaged)
              yield* inventory.takeBack(code, damaged > 0 ? "repair" : "home")
              if (back !== null) yield* ordering.giveBack(order, "deposit", back)
              if (damaged > 0) yield* messages.write({ template: "damage_found", orderCode: code })
              yield* messages.write({ template: "review", orderCode: code, sendAfter: morning(addDays(today, 1)) })
            }),
          )
          return yield* store.find(code)
        }),

        jump: Effect.fn("Rental.jump")(function* (code: string, to: "active" | "return_due", by: string) {
          yield* transaction(Effect.flatMap(store.lock(code), (order) => store.move(order, to, by)))
          return yield* store.find(code)
        }),

        nightly: Effect.gen(function* () {
          const today = yield* currentDay
          const ends = ({ selection }: OrderRow) => selection.end ?? today
          const tell = (template: "return_soon" | "return_due" | "overdue", order: OrderRow, key?: string) =>
            messages.write({ template, orderCode: order.code, sendAfter: morning(today), ...(key ? { key } : {}) })

          yield* eachDue("with_customer", ({ selection }) => (selection.start ?? today) <= today, (order) => store.move(order, "active", "sistem"))
          yield* eachDue("active", (order) => ends(order) === addDays(today, 1), (order) => tell("return_soon", order))
          yield* eachDue("active", (order) => ends(order) < today, (order) => Effect.andThen(store.move(order, "return_due", "sistem"), tell("return_due", order)))
          yield* eachDue("return_due", (order) => returnDeadline(ends(order)) < today, (order) => store.move(order, "overdue", "sistem"))
          yield* eachDue(
            "overdue",
            (order) => addDays(returnDeadline(ends(order)), rentalRules.lostAfterDays) < today,
            (order) => Effect.andThen(store.move(order, "damaged_or_lost", "sistem"), inventory.takeBack(order.code, "lost")),
          )
          yield* eachDue("overdue", () => true, (order) => tell("overdue", order, today))

          for (const { orderCode } of yield* transaction(inventory.nightly(today))) {
            const order = yield* Effect.orDie(store.find(orderCode))
            if (order.status !== "paid" && order.status !== "preparing") continue
            if ((order.selection.start ?? today) <= today) yield* Effect.ignore(ordering.cancel(orderCode, "sistem", "Modem belum kembali dari penyewa sebelumnya"))
            else yield* messages.write({ template: "staff_unit_missing", orderCode })
          }
        }).pipe(Effect.withSpan("Rental.nightly")),
      })
    }),
  )
}
