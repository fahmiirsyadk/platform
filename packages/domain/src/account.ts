import { Schema } from "effect"
import { IsoDate } from "./date.ts"
import { OrderStatus } from "./lifecycle.ts"
import { Customer } from "./order.ts"
import { Plan } from "./product.ts"

export const ContactChannel = Schema.Literals(["email", "whatsapp"])
export type ContactChannel = typeof ContactChannel.Type

export interface Contact {
  readonly channel: ContactChannel
  readonly value: string
}

export function readContact(typed: string): Contact | undefined {
  const text = typed.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { channel: "email", value: text.toLowerCase() }
  if (!/^\+?[\d\s-]+$/.test(text)) return undefined
  const local = text.replace(/\D/g, "").replace(/^(62|0)/, "")
  return /^8\d{7,12}$/.test(local) ? { channel: "whatsapp", value: `62${local}` } : undefined
}

export const accountRules = {
  codeLength: 6,
  codeMinutes: 10,
  codeTries: 5,
  resendSeconds: 30,
  codesPerDay: 10,
  sessionDays: 30,
} as const

export const Account = Schema.Struct({
  contact: Schema.String,
  channel: ContactChannel,
  customer: Schema.NullOr(Customer),
})
export type Account = typeof Account.Type

export const OrderSummary = Schema.Struct({
  code: Schema.String,
  destination: Schema.String,
  plan: Plan,
  start: Schema.optional(IsoDate),
  end: Schema.optional(IsoDate),
  total: Schema.Int,
  status: OrderStatus,
})
export type OrderSummary = typeof OrderSummary.Type
