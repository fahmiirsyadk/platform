import { Schema } from "effect"
import type { ProductKind } from "./product.ts"

export const OrderStatus = Schema.Literals([
  "awaiting_payment",
  "paid",
  "expired",
  "cancelled",
  "preparing",
  "shipped",
  "ready_for_pickup",
  "with_customer",
  "active",
  "return_due",
  "overdue",
  "return_in_transit",
  "received",
  "damaged_or_lost",
  "issued",
  "issue_failed",
  "closed",
])
export type OrderStatus = typeof OrderStatus.Type

export type DeliveryMethod = "courier" | "booth" | "office" | "email"

const rental: Partial<Record<OrderStatus, ReadonlyArray<OrderStatus>>> = {
  awaiting_payment: ["paid", "expired"],
  expired: ["paid"],
  paid: ["preparing", "cancelled"],
  preparing: ["shipped", "ready_for_pickup", "cancelled"],
  shipped: ["with_customer"],
  ready_for_pickup: ["with_customer", "cancelled"],
  with_customer: ["active"],
  active: ["return_due", "return_in_transit", "received"],
  return_due: ["return_in_transit", "received", "overdue"],
  overdue: ["return_in_transit", "received", "damaged_or_lost"],
  return_in_transit: ["received", "overdue"],
  received: ["closed", "damaged_or_lost"],
  damaged_or_lost: ["closed"],
}

const shippedGoods: typeof rental = {
  awaiting_payment: ["paid", "expired"],
  expired: ["paid"],
  paid: ["preparing", "cancelled"],
  preparing: ["shipped", "ready_for_pickup", "cancelled"],
  shipped: ["closed"],
  ready_for_pickup: ["closed", "cancelled"],
}

const digital: typeof rental = {
  awaiting_payment: ["paid", "expired"],
  expired: ["paid"],
  paid: ["issued", "issue_failed"],
  issue_failed: ["issued", "cancelled"],
  issued: ["closed"],
}

const table: Record<ProductKind, typeof rental> = {
  wifi: rental,
  sim: shippedGoods,
  esim: digital,
}

export function nextStatuses(kind: ProductKind, status: OrderStatus): ReadonlyArray<OrderStatus> {
  return table[kind][status] ?? []
}

export function canTransition(kind: ProductKind, from: OrderStatus, to: OrderStatus): boolean {
  return nextStatuses(kind, from).includes(to)
}

export function happyPath(kind: ProductKind, method: DeliveryMethod): ReadonlyArray<OrderStatus> {
  const handover: OrderStatus = method === "courier" ? "shipped" : "ready_for_pickup"
  switch (kind) {
    case "wifi":
      return [
        "paid",
        "preparing",
        handover,
        "with_customer",
        "active",
        "return_due",
        "return_in_transit",
        "received",
        "closed",
      ]
    case "sim":
      return ["paid", "preparing", handover, "closed"]
    case "esim":
      return ["paid", "issued"]
  }
}

export const canCancel = (kind: ProductKind, status: OrderStatus): boolean => kind !== "esim" && canTransition(kind, status, "cancelled")

export const canReturn = (status: OrderStatus): boolean => canTransition("wifi", status, "return_in_transit")
