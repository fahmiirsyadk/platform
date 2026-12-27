import { findDestination } from "@rent/catalog"
import { type Invoice, type InvoiceLine, type IsoDate, type Order, type RefundCause, spoken, todayInJakarta } from "@rent/domain"
import { Clock, Context, Effect, Layer } from "effect"
import { Database } from "../../db/index.ts"

type Billable = Pick<Order, "code" | "selection" | "plan" | "customer" | "quote" | "paymentMethod" | "language">

type Body = Pick<Invoice, "customer" | "lines" | "charge" | "deposit" | "total" | "paymentMethod">

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`

const phrases = {
  id: {
    tag: "id-ID",
    until: "sampai",
    rental: (place: string, count: number, days: number, dates: string | undefined) => `Sewa Pocket WiFi ${place}, ${count} unit, ${dates ? `${dates} (${days} hari)` : `${days} hari`}`,
    esim: (place: string, count: number, days: number) => `eSIM ${place}, ${count} paket, ${days} hari`,
    sim: (place: string, count: number, days: number) => `SIM Card ${place}, ${count} kartu, ${days} hari`,
    delivery: "Ongkos kirim",
    discount: (codes: string) => `Potongan kupon ${codes}`,
  },
  en: {
    tag: "en-GB",
    until: "to",
    rental: (place: string, count: number, days: number, dates: string | undefined) => `Pocket WiFi rental for ${place}, ${plural(count, "unit")}, ${dates ? `${dates} (${plural(days, "day")})` : plural(days, "day")}`,
    esim: (place: string, count: number, days: number) => `eSIM for ${place}, ${plural(count, "plan")}, ${plural(days, "day")}`,
    sim: (place: string, count: number, days: number) => `SIM card for ${place}, ${plural(count, "card")}, ${plural(days, "day")}`,
    delivery: "Delivery fee",
    discount: (codes: string) => `Coupon discount ${codes}`,
  },
} as const

const linesOf = ({ selection, plan, quote, language = "id" }: Billable): ReadonlyArray<InvoiceLine> => {
  const words = phrases[language]
  const long = new Intl.DateTimeFormat(words.tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
  const dateText = (date: IsoDate) => long.format(new Date(`${date}T00:00:00Z`))
  const rangeText = (start: IsoDate, end: IsoDate) => `${start.slice(0, 7) === end.slice(0, 7) ? Number(start.slice(8)) : dateText(start)} ${words.until} ${dateText(end)}`
  const found = findDestination(selection.destination)
  const place = found ? spoken(found, language).name : selection.destination
  const { start, end, quantity } = selection
  const textOf = (code: InvoiceLine["code"]): string => {
    switch (code) {
      case "rental":
        return words.rental(place, quantity, quote.days, start && end ? rangeText(start, end) : undefined)
      case "plan":
        return words[plan.kind === "esim" ? "esim" : "sim"](place, quantity, plan.kind === "wifi" ? quote.days : plan.days)
      case "delivery":
        return words.delivery
      case "discount":
        return words.discount(new Intl.ListFormat(words.tag).format(selection.vouchers ?? []))
    }
  }
  return quote.lines.flatMap((line) => {
    if (line.code === "deposit" || line.amount === 0) return []
    return [{ code: line.code, text: textOf(line.code), amount: line.amount }]
  })
}

export class Billing extends Context.Service<
  Billing,
  {
    issue(order: Billable): Effect.Effect<string>
    credit(orderCode: string, cause: RefundCause, amount: number): Effect.Effect<void>
    find(orderCode: string): Effect.Effect<Invoice | null>
  }
>()("@rent/api/modules/billing/Billing") {
  static readonly layer = Layer.effect(
    Billing,
    Effect.gen(function* () {
      const sql = yield* Database

      const nextNumber = Effect.fnUntraced(function* (prefix: "INV" | "NK", now: number) {
        const date = todayInJakarta(now)
        const period = `${prefix}/${date.slice(0, 4)}/${date.slice(5, 7)}`
        const [row] = yield* Effect.orDie(sql<{ readonly last: number }>`insert into invoice_numbers (period, last) values (${period}, 1)
          on conflict (period) do update set last = invoice_numbers.last + 1 returning last`)
        return `${period}/${String(row?.last ?? 0).padStart(4, "0")}`
      })

      return Billing.of({
        issue: Effect.fn("Billing.issue")(function* (order: Billable) {
          const [locked] = yield* Effect.orDie(sql<{ readonly code: string }>`select code from orders where code = ${order.code} for update`)
          if (!locked) return yield* Effect.die(`pesanan ${order.code} tidak ada`)
          const [existing] = yield* Effect.orDie(sql<{ readonly number: string }>`select number from invoices where order_code = ${order.code}`)
          if (existing) return existing.number

          const now = yield* Clock.currentTimeMillis
          const number = yield* nextNumber("INV", now)
          const { quote } = order
          const body: Body = {
            customer: { name: order.customer.name, email: order.customer.email },
            lines: [...linesOf(order)],
            charge: quote.charge,
            deposit: quote.deposit,
            total: quote.total,
            paymentMethod: order.paymentMethod,
          }
          yield* Effect.orDie(sql`insert into invoices ${sql.insert({
            number,
            orderCode: order.code,
            issuedAt: new Date(now),
            body: sql.json(body),
          })}`)
          return number
        }),

        credit: Effect.fn("Billing.credit")(function* (orderCode: string, cause: RefundCause, amount: number) {
          if (amount <= 0) return
          const [invoice] = yield* Effect.orDie(sql<{ readonly number: string }>`select number from invoices where order_code = ${orderCode} for update`)
          if (!invoice) return
          const [existing] = yield* Effect.orDie(sql<{ readonly number: string }>`select number from credit_notes where invoice_number = ${invoice.number} and cause = ${cause}`)
          if (existing) return
          const now = yield* Clock.currentTimeMillis
          const number = yield* nextNumber("NK", now)
          yield* Effect.orDie(sql`insert into credit_notes ${sql.insert({
            number,
            invoiceNumber: invoice.number,
            cause,
            amount,
            issuedAt: new Date(now),
          })}`)
        }),

        find: Effect.fn("Billing.find")(function* (orderCode: string) {
          const [row] = yield* Effect.orDie(sql<{ readonly number: string; readonly orderCode: string; readonly issuedAt: Date; readonly body: Body }>`
            select number, order_code, issued_at, body from invoices where order_code = ${orderCode}`)
          if (!row) return null
          const credits = yield* Effect.orDie(sql<{ readonly number: string; readonly cause: RefundCause; readonly amount: number; readonly issuedAt: Date }>`
            select number, cause, amount, issued_at from credit_notes where invoice_number = ${row.number} order by issued_at, number`)
          return {
            ...row.body,
            number: row.number,
            orderCode: row.orderCode,
            issuedAt: row.issuedAt.getTime(),
            credits: credits.map((credit) => ({ number: credit.number, cause: credit.cause, amount: credit.amount, issuedAt: credit.issuedAt.getTime() })),
          }
        }),
      })
    }),
  )
}
