import type { CreateOrder } from "@rent/api-contract"
import { booths, courierWorkingDays } from "@rent/catalog"
import {
  DeliveryUnavailable,
  GatewayUnavailable,
  type InvalidDates,
  InvalidTransition,
  type Order,
  OrderConflict,
  type OrderNotFound,
  type PlanNotFound,
  PriceChanged,
  type RefundAccount,
  RefundAccountRequired,
  type RefundCause,
  RefundNotFound,
  type Selection,
  StockUnavailable,
  type VoucherInvalid,
  canCancel,
  deliveryOptions,
  holdPeriod,
  orderCodeRules,
  pickupDates,
  pickupTimes,
  quoteFor,
  readContact,
  rentalRules,
  todayInJakarta,
} from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, inTransaction } from "../../db/index.ts"
import { Billing } from "../billing/index.ts"
import { Inventory } from "../inventory/index.ts"
import { Notifications } from "../notification/index.ts"
import { Ledger, type OpenPayment, PaymentGateway } from "../payment/index.ts"
import { Pricing } from "../pricing/index.ts"
import { type OrderRow, OrderStore } from "./store.ts"

export { type OrderFilter, type OrderRow, OrderStore } from "./store.ts"

type SelectionError = PlanNotFound | InvalidDates | VoucherInvalid

const MINUTE = 60_000
const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

const newCode = Effect.sync(() => {
  const bytes = crypto.getRandomValues(new Uint8Array(orderCodeRules.length))
  return `${orderCodeRules.prefix}${Array.from(bytes, (b) => alphabet[b % 32]).join("")}`
})

const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, canonical(v)]),
    )
  }
  return value
}

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

const sameCreate = (existing: Order, input: CreateOrder): boolean =>
  existing.paymentMethod === input.paymentMethod &&
  existing.quote.total === input.expectedTotal &&
  existing.language === input.language &&
  sameJson(existing.selection, input.selection) &&
  sameJson(existing.delivery, input.delivery) &&
  sameJson(existing.customer, input.customer) &&
  sameJson(existing.refund ?? null, input.refund ?? null)

export class Ordering extends Context.Service<
  Ordering,
  {
    available(selection: Selection): Effect.Effect<number | null, SelectionError>
    known(key: string): Effect.Effect<string | undefined>
    create(input: CreateOrder): Effect.Effect<Order, SelectionError | StockUnavailable | DeliveryUnavailable | PriceChanged | RefundAccountRequired | OrderConflict | GatewayUnavailable>
    find(code: string): Effect.Effect<Order, OrderNotFound>
    of(contact: string): Effect.Effect<ReadonlyArray<Order>>
    settle(code: string, now?: "now"): Effect.Effect<Order, OrderNotFound | GatewayUnavailable>
    settleTransaction(transactionId: string): Effect.Effect<void, GatewayUnavailable>
    readonly reconcile: Effect.Effect<number>
    readonly expireDue: Effect.Effect<number>
    cancel(code: string, by: string, note?: string): Effect.Effect<Order, OrderNotFound | InvalidTransition>
    setRefundAccount(code: string, account: RefundAccount, owner: boolean): Effect.Effect<Order, OrderNotFound | RefundNotFound>
    giveBack(order: OrderRow, cause: RefundCause, amount: number, paymentId?: string): Effect.Effect<void>
    refundInFull(order: OrderRow, cause: "cancelled" | "esim_failed"): Effect.Effect<void>
  }
>()("@rent/api/modules/ordering/Ordering") {
  static readonly layerNoDeps = Layer.effect(
    Ordering,
    Effect.gen(function* () {
      const sql = yield* Database
      const store = yield* OrderStore
      const pricing = yield* Pricing
      const inventory = yield* Inventory
      const gateway = yield* PaymentGateway
      const ledger = yield* Ledger
      const billing = yield* Billing
      const messages = yield* Notifications

      const transaction = inTransaction(sql)

      const checkDelivery = Effect.fnUntraced(function* ({ delivery, selection }: CreateOrder, plan: Order["plan"]) {
        const today = todayInJakarta(yield* Clock.currentTimeMillis)
        const options = deliveryOptions(plan.kind, today, selection.start, courierWorkingDays)
        if (!options.includes(delivery.method)) {
          const late = delivery.method === "courier" && plan.kind !== "esim"
          return yield* new DeliveryUnavailable({ reason: late ? "too_late" : "wrong_method" })
        }
        if (delivery.method !== "booth" && delivery.method !== "office") return
        if (delivery.method === "booth" && !booths.some((b) => b.id === delivery.boothId)) return yield* new DeliveryUnavailable({ reason: "unknown_booth" })
        if (selection.start && (!delivery.date || !pickupDates(delivery.method, selection.start).includes(delivery.date))) return yield* new DeliveryUnavailable({ reason: "wrong_date" })
        if (delivery.time && !pickupTimes(delivery.method).includes(delivery.time)) return yield* new DeliveryUnavailable({ reason: "wrong_time" })
      })

      const hold = ({ code, plan, selection: { start, end, quantity }, delivery }: Pick<OrderRow, "code" | "plan" | "selection" | "delivery">) =>
        plan.kind === "wifi" && start && end ? inventory.hold(code, plan.tier, quantity, holdPeriod(delivery.method, start, end)) : Effect.void

      const giveBack = Effect.fnUntraced(function* (order: OrderRow, cause: RefundCause, amount: number, paymentId?: string) {
        const id = yield* ledger.refund(order.code, cause, amount, paymentId)
        if (id) yield* messages.write({ template: order.refundAccount ? "staff_refund_ready" : "account_needed", orderCode: order.code, key: id })
      })

      const refundInFull = Effect.fnUntraced(function* (order: OrderRow, cause: "cancelled" | "esim_failed") {
        yield* ledger.settleDeposit(order.code, 0, 0)
        yield* billing.credit(order.code, cause, order.quote.charge)
        yield* messages.write({ template: "order_cancelled", orderCode: order.code })
        yield* giveBack(order, cause, order.quote.total)
      })

      const known = Effect.fnUntraced(function* (key: string) {
        const [row] = yield* Effect.orDie(sql<{ readonly code: string }>`select code from orders where idempotency_key = ${key}`)
        return row?.code
      })

      const openPayment = Effect.fnUntraced(function* (code: string) {
        const order = yield* Effect.orDie(store.find(code))
        if (order.status !== "awaiting_payment") return order
        const pending = (yield* ledger.unpaid(code)).find((p) => p.transactionId === null)
        if (!pending) return order
        const opened = yield* gateway.create({
          id: pending.id,
          orderCode: code,
          amount: order.quote.total,
          method: order.paymentMethod,
          description: `Pesanan Reroute ${code}`,
          expiresAt: order.payBefore,
          language: order.language ?? "id",
        })
        yield* ledger.opened(pending.id, opened)
        return yield* Effect.orDie(store.find(code))
      })

      const record = Effect.fnUntraced(function* (payment: OpenPayment, method: string | null) {
        const order = yield* Effect.orDie(store.lock(payment.orderCode))
        if (!(yield* ledger.record(payment.id, method))) return
        const back = Effect.fnUntraced(function* (cause: RefundCause) {
          yield* giveBack(order, cause, order.quote.total, payment.id)
          yield* messages.write({ template: "late_payment", orderCode: order.code, key: payment.id })
        })
        if (order.status === "cancelled") return yield* back("late_payment")
        if (order.status !== "awaiting_payment" && order.status !== "expired") return yield* back("double_payment")
        if (order.status === "expired" && (yield* hold(order).pipe(Effect.isFailure))) return yield* back("late_payment")

        const paid = yield* Effect.orDie(store.move(order, "paid", "sistem"))
        yield* ledger.holdDeposit(paid.code, paid.quote.deposit)
        yield* billing.issue(paid)
        yield* messages.write({ template: "order_paid", orderCode: paid.code })
      })

      const ask = Effect.fnUntraced(function* (payment: OpenPayment, now?: "now") {
        if (payment.transactionId === null) return
        if (!(yield* ledger.mayAsk(payment.id)) && now === undefined) return
        const { paid, method } = yield* gateway.status(payment.transactionId)
        if (paid) yield* transaction(record(payment, method))
      })

      const expire = (code: string) =>
        transaction(
          Effect.gen(function* () {
            const order = yield* store.lock(code)
            if (order.status !== "awaiting_payment") return
            yield* Effect.orDie(store.move(order, "expired", "sistem"))
            yield* inventory.release(code)
            yield* ledger.close(code)
            yield* messages.write({ template: "order_expired", orderCode: code })
          }),
        )

      const each = (codes: ReadonlyArray<string>, work: (code: string) => Effect.Effect<unknown, unknown>) =>
        Effect.forEach(codes, (code) => work(code).pipe(Effect.catchCause((cause) => Effect.logWarning(`Pesanan ${code} belum bisa diurus`, cause))), { discard: true, concurrency: 4 })

      return Ordering.of({
        giveBack,
        refundInFull,
        known,

        available: Effect.fn("Ordering.available")(function* (selection: Selection) {
          const { plan } = yield* pricing.price(selection)
          if (plan.kind !== "wifi" || !selection.start || !selection.end) return null
          return yield* inventory.free(plan.tier, holdPeriod("booth", selection.start, selection.end))
        }),

        create: Effect.fn("Ordering.create")(function* (input: CreateOrder) {
          const before = yield* known(input.idempotencyKey)
          if (before) {
            const existing = yield* Effect.orDie(store.find(before))
            if (!sameCreate(existing, input)) return yield* new OrderConflict()
            return yield* openPayment(before)
          }

          const { plan, quote: listed } = yield* pricing.price(input.selection)
          const quote = quoteFor(input.paymentMethod, listed)
          yield* checkDelivery(input, plan)
          if (quote.total !== input.expectedTotal) return yield* new PriceChanged({ total: quote.total })
          if (quote.deposit > 0 && !input.refund) return yield* new RefundAccountRequired()
          if (!gateway.methods.includes(input.paymentMethod)) return yield* new GatewayUnavailable()

          const code = yield* newCode
          const now = yield* Clock.currentTimeMillis
          const payBefore = now + rentalRules.paymentWindowMinutes * MINUTE
          const { selection, delivery, customer, language } = input
          const saved = yield* transaction(
            Effect.gen(function* () {
              const rows = yield* Effect.orDie(sql`
                insert into orders ${sql.insert({
                  code,
                  idempotencyKey: input.idempotencyKey,
                  kind: plan.kind,
                  status: "awaiting_payment",
                  email: readContact(customer.email)?.value ?? "",
                  whatsapp: readContact(customer.whatsapp)?.value ?? "",
                  startDate: selection.start ?? null,
                  endDate: selection.end ?? null,
                  detail: sql.json({ selection, plan, delivery, customer, quote, ...(language ? { language } : {}) }),
                  paymentMethod: input.paymentMethod,
                  total: quote.total,
                  refundAccount: input.refund ? sql.json(input.refund) : null,
                  createdAt: new Date(now),
                  payBefore: new Date(payBefore),
                })} on conflict (idempotency_key) do nothing returning code`)
              if (rows.length === 0) return yield* known(input.idempotencyKey)
              yield* Effect.orDie(sql`insert into order_events ${sql.insert({ orderCode: code, status: "awaiting_payment", at: new Date(now), by: "pelanggan" })}`)
              yield* hold({ code, plan, selection, delivery })
              yield* ledger.bill(code, quote.total)
              yield* messages.write({ template: "order_created", orderCode: code })
              yield* messages.write({ template: "pay_soon", orderCode: code, sendAfter: payBefore - 15 * MINUTE })
              return code
            }),
          )
          const finalCode = saved ?? code
          if (finalCode !== code) {
            const existing = yield* Effect.orDie(store.find(finalCode))
            if (!sameCreate(existing, input)) return yield* new OrderConflict()
          }
          return yield* openPayment(finalCode)
        }),

        find: store.find,

        of: (contact) => store.list({ contact }),

        settle: Effect.fn("Ordering.settle")(function* (code: string, now?: "now") {
          yield* store.find(code)
          for (const payment of yield* ledger.unpaid(code)) yield* ask(payment, now)
          const order = yield* store.find(code)
          if (order.status !== "awaiting_payment") return order
          if ((yield* Clock.currentTimeMillis) <= order.payBefore) return yield* openPayment(code)
          yield* expire(code)
          return yield* store.find(code)
        }),

        settleTransaction: Effect.fn("Ordering.settleTransaction")(function* (transactionId: string) {
          const payment = yield* ledger.byTransaction(transactionId)
          if (payment) yield* ask(payment, "now")
        }),

        reconcile: Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis
          const rows = yield* Effect.orDie(sql<{ readonly code: string }>`
            select distinct o.code from orders o join payments p on p.order_code = o.code
            where p.recorded_at is null and p.transaction_id is not null and o.pay_before > ${new Date(now - 24 * 60 * MINUTE)}`)
          yield* each(rows.map((r) => r.code), (code) => Effect.flatMap(ledger.unpaid(code), (open) => Effect.forEach(open, (payment) => ask(payment, "now"), { discard: true })))
          return rows.length
        }).pipe(Effect.withSpan("Ordering.reconcile")),

        expireDue: Effect.gen(function* () {
          const now = new Date(yield* Clock.currentTimeMillis)
          const rows = yield* Effect.orDie(sql<{ readonly code: string }>`select code from orders where status = 'awaiting_payment' and pay_before < ${now} order by pay_before limit 100`)
          yield* each(rows.map((r) => r.code), (code) =>
            Effect.gen(function* () {
              for (const payment of yield* ledger.unpaid(code)) yield* Effect.ignore(ask(payment, "now"))
              yield* expire(code)
            }),
          )
          return rows.length
        }).pipe(Effect.withSpan("Ordering.expireDue")),

        cancel: Effect.fn("Ordering.cancel")(function* (code: string, by: string, note?: string) {
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              if (!canCancel(order.kind, order.status)) return yield* new InvalidTransition({ from: order.status, to: "cancelled" })
              yield* store.move(order, "cancelled", by, note)
              yield* inventory.takeBack(code, "home")
              yield* inventory.release(code)
              yield* refundInFull(order, "cancelled")
            }),
          )
          return yield* store.find(code)
        }),

        setRefundAccount: Effect.fn("Ordering.setRefundAccount")(function* (code: string, account: RefundAccount, owner: boolean) {
          yield* transaction(
            Effect.gen(function* () {
              const order = yield* store.lock(code)
              const waiting = yield* Effect.orDie(sql<{ readonly id: string }>`select id from refunds where order_code = ${code} and sent_at is null`)
              if (waiting.length === 0 || !owner || order.refundAccount) return yield* new RefundNotFound()
              yield* Effect.orDie(sql`update orders set refund_account = ${sql.json(account)} where code = ${code}`)
              for (const { id } of waiting) yield* messages.write({ template: "staff_refund_ready", orderCode: code, key: id })
            }),
          )
          return yield* store.find(code)
        }),
      })
    }),
  )
}
