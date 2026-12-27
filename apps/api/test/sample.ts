import { type Order, type OrderStatus, addDays, readContact } from "@rent/domain"
import { Effect } from "effect"
import { Database } from "../src/db/index.ts"

export const NOW = Date.parse("2026-12-26T03:00:00Z")

export const sampleOrder = (change: Partial<Order> = {}): Order => {
  const start = "2027-01-10"
  return {
    code: "RR-CONTOH0001",
    selection: { destination: "japan", planId: "wifi-japan-savvy", quantity: 1, start, end: addDays(start, 4) },
    plan: { id: "wifi-japan-savvy", kind: "wifi", tier: "savvy", pricePerDay: 40_000, deposit: 500_000, maxDevices: 5 },
    delivery: { method: "booth", boothId: "cgk-t3" },
    customer: { name: "Rani Putri", email: "rani@example.com", whatsapp: "0812 3456 7890" },
    paymentMethod: "qris",
    quote: {
      lines: [{ code: "rental", amount: 200_000 }, { code: "delivery", amount: 0 }, { code: "deposit", amount: 500_000 }],
      charge: 200_000,
      deposit: 500_000,
      total: 700_000,
      days: 5,
    },
    status: "awaiting_payment",
    events: [{ status: "awaiting_payment", at: NOW }],
    createdAt: NOW,
    payBefore: NOW + 3_600_000,
    payLink: null,
    payCode: null,
    refunds: [],
    deposit: null,
    invoice: null,
    shipment: null,
    esims: [],
    ...change,
  }
}

export const saveSample = Effect.fnUntraced(function* (order: Order, status: OrderStatus = order.status) {
  const sql = yield* Database
  const { selection, plan, delivery, customer, quote } = order
  yield* sql`insert into orders ${sql.insert({
    code: order.code,
    idempotencyKey: order.code,
    kind: plan.kind,
    status,
    email: readContact(customer.email)?.value ?? "",
    whatsapp: readContact(customer.whatsapp)?.value ?? "",
    startDate: selection.start ?? null,
    endDate: selection.end ?? null,
    detail: sql.json({ selection, plan, delivery, customer, quote }),
    paymentMethod: order.paymentMethod,
    total: quote.total,
    createdAt: new Date(order.createdAt),
    payBefore: new Date(order.payBefore),
  })}`
}, Effect.orDie)
