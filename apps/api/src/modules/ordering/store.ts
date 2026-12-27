import {
  type Deposit,
  InvalidTransition,
  type Order,
  type OrderEvent,
  OrderNotFound,
  type OrderStatus,
  type PaymentMethod,
  type ProductKind,
  type Refund,
  type RefundAccount,
  canTransition,
} from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database, type Fragment } from "../../db/index.ts"

type Detail = Pick<Order, "selection" | "plan" | "delivery" | "customer" | "quote" | "language">

export interface OrderRow extends Detail {
  readonly code: string
  readonly kind: ProductKind
  readonly status: OrderStatus
  readonly paymentMethod: PaymentMethod
  readonly refundAccount: RefundAccount | null
  readonly returnDate: string | null
  readonly payBefore: number
}

export interface OrderFilter {
  readonly contact?: string
  readonly status?: OrderStatus | undefined
  readonly search?: string | undefined
}

export class OrderStore extends Context.Service<
  OrderStore,
  {
    lock(code: string): Effect.Effect<OrderRow, OrderNotFound>
    move(order: OrderRow, to: OrderStatus, by: string, note?: string): Effect.Effect<OrderRow, InvalidTransition>
    find(code: string): Effect.Effect<Order, OrderNotFound>
    list(filter: OrderFilter): Effect.Effect<ReadonlyArray<Order>>
  }
>()("@rent/api/modules/ordering/OrderStore") {
  static readonly layer = Layer.effect(
    OrderStore,
    Effect.gen(function* () {
      const sql = yield* Database

      interface Row {
        readonly code: string
        readonly kind: ProductKind
        readonly status: OrderStatus
        readonly detail: Detail
        readonly paymentMethod: PaymentMethod
        readonly refundAccount: RefundAccount | null
        readonly shipment: string | null
        readonly returnReceipt: string | null
        readonly returnDate: string | null
        readonly createdAt: Date
        readonly payBefore: Date
        readonly events: ReadonlyArray<OrderEvent>
        readonly refunds: ReadonlyArray<Refund>
        readonly deposit: Deposit | null
        readonly invoice: string | null
        readonly payLink: string | null
        readonly payCode: string | null
        readonly esims: ReadonlyArray<string>
      }

      const read = (where: Fragment) => Effect.orDie(Effect.map(sql<Row>`
        select o.*,
          (select coalesce(json_agg(json_build_object('status', e.status, 'at', (extract(epoch from e.at) * 1000)::bigint) order by e.id), '[]')
            from order_events e where e.order_code = o.code) as events,
          (select coalesce(json_agg(json_build_object(
              'id', r.id, 'cause', r.cause, 'amount', r.amount,
              'state', case when r.sent_at is not null then 'sent' when o.refund_account is null then 'needs_account' else 'ready' end,
              'createdAt', (extract(epoch from r.created_at) * 1000)::bigint, 'sentAt', (extract(epoch from r.sent_at) * 1000)::bigint
            ) order by r.created_at, r.id), '[]') from refunds r where r.order_code = o.code) as refunds,
          (select json_build_object('state', d.state, 'amount', d.amount, 'fee', d.fee, 'charge', d.charge) from deposits d where d.order_code = o.code) as deposit,
          (select i.number from invoices i where i.order_code = o.code) as invoice,
          bill.link as pay_link, bill.code as pay_code,
          coalesce((select s.qrs from esim_profiles s where s.order_code = o.code and s.state = 'ready'), '[]') as esims
        from orders o
          left join lateral (select p.link, p.code from payments p where p.order_code = o.code and p.recorded_at is null and p.closed_at is null order by p.created_at desc limit 1) bill on true
        where ${where} order by o.created_at desc, o.code limit 200`, (rows) => rows.map(toOrder)))

      const toOrder = ({ detail, returnReceipt, returnDate, refundAccount, createdAt, payBefore, ...row }: Row): Order => ({
        code: row.code,
        ...detail,
        paymentMethod: row.paymentMethod,
        status: row.status,
        events: row.events,
        createdAt: createdAt.getTime(),
        payBefore: payBefore.getTime(),
        payLink: row.payLink,
        payCode: row.payCode,
        ...(refundAccount ? { refund: refundAccount } : {}),
        refunds: row.refunds,
        deposit: row.deposit,
        invoice: row.invoice,
        shipment: row.shipment,
        ...(returnDate ? { returnProof: { receipt: returnReceipt ?? "", date: returnDate } } : {}),
        esims: row.esims,
      })

      return OrderStore.of({
        lock: Effect.fn("OrderStore.lock")(function* (code: string) {
          const [row] = yield* Effect.orDie(sql<Pick<Row, "code" | "kind" | "status" | "detail" | "paymentMethod" | "refundAccount" | "returnDate" | "payBefore">>`
            select code, kind, status, detail, payment_method, refund_account, return_date, pay_before from orders where code = ${code} for update`)
          if (!row) return yield* new OrderNotFound({ code })
          const { detail, payBefore, ...rest } = row
          return { ...rest, ...detail, payBefore: payBefore.getTime() }
        }),

        move: Effect.fn("OrderStore.move")(function* (order: OrderRow, to: OrderStatus, by: string, note?: string) {
          if (!canTransition(order.kind, order.status, to)) return yield* new InvalidTransition({ from: order.status, to })
          const at = new Date(yield* Clock.currentTimeMillis)
          yield* Effect.orDie(sql`update orders set status = ${to} where code = ${order.code}`)
          yield* Effect.orDie(sql`insert into order_events ${sql.insert({ orderCode: order.code, status: to, at, by, note: note ?? null })}`)
          return { ...order, status: to }
        }),

        find: Effect.fn("OrderStore.find")(function* (code: string) {
          const [order] = yield* read(sql`o.code = ${code}`)
          return order ?? (yield* new OrderNotFound({ code }))
        }),

        list: Effect.fn("OrderStore.list")(({ contact, status, search }: OrderFilter) => {
          const like = `%${(search ?? "").trim().replace(/[\\%_]/g, "\\$&")}%`
          return read(sql.and([
            sql`true`,
            ...(contact === undefined ? [] : [sql`(o.email = ${contact} or o.whatsapp = ${contact})`]),
            ...(status ? [sql`o.status = ${status}`] : []),
            ...(search?.trim() ? [sql`(o.code ilike ${like} or o.email ilike ${like} or o.detail->'customer'->>'name' ilike ${like})`] : []),
          ]))
        }),
      })
    }),
  )
}
