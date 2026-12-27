import { Schema } from "effect"
import { ContactChannel } from "./account.ts"
import type { OrderStatus } from "./lifecycle.ts"

export const MessageTemplate = Schema.Literals([
  "order_created",
  "pay_soon",
  "order_paid",
  "order_expired",
  "late_payment",
  "esim_issued",
  "issue_failed",
  "shipped",
  "ready_for_pickup",
  "return_soon",
  "return_due",
  "overdue",
  "return_received",
  "damage_found",
  "account_needed",
  "refund_sent",
  "order_cancelled",
  "review",
  "support_answer",
  "staff_refund_ready",
  "staff_issue_failed",
  "staff_unit_missing",
  "staff_support",
])
export type MessageTemplate = typeof MessageTemplate.Type

export const messageChannels: Record<MessageTemplate, ReadonlyArray<ContactChannel>> = {
  order_created: ["email"],
  pay_soon: ["email", "whatsapp"],
  order_paid: ["email", "whatsapp"],
  order_expired: ["email"],
  late_payment: ["email", "whatsapp"],
  esim_issued: ["email"],
  issue_failed: ["email"],
  shipped: ["whatsapp"],
  ready_for_pickup: ["email", "whatsapp"],
  return_soon: ["email", "whatsapp"],
  return_due: ["whatsapp"],
  overdue: ["whatsapp"],
  return_received: ["email"],
  damage_found: ["email", "whatsapp"],
  account_needed: ["email", "whatsapp"],
  refund_sent: ["email"],
  order_cancelled: ["email"],
  review: ["email"],
  support_answer: ["email", "whatsapp"],
  staff_refund_ready: ["email"],
  staff_issue_failed: ["email"],
  staff_unit_missing: ["email"],
  staff_support: ["email"],
}

export const PendingMessage = Schema.Struct({
  id: Schema.String,
  orderCode: Schema.String,
  template: MessageTemplate,
  channel: ContactChannel,
  state: Schema.Literals(["queued", "sending", "failed"]),
  attempts: Schema.Int,
  sendAfter: Schema.Number,
})
export type PendingMessage = typeof PendingMessage.Type

export const MessageBoard = Schema.Struct({
  sent: Schema.Int,
  waiting: Schema.Int,
  scheduled: Schema.Int,
  failed: Schema.Int,
  pending: Schema.Array(PendingMessage),
})
export type MessageBoard = typeof MessageBoard.Type

export const messageOnlyWhile: Partial<Record<MessageTemplate, ReadonlyArray<OrderStatus>>> = {
  pay_soon: ["awaiting_payment"],
  return_soon: ["with_customer", "active"],
  return_due: ["return_due"],
  overdue: ["overdue"],
  review: ["closed"],
}
