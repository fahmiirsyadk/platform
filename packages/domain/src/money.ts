import { Schema } from "effect"

export const PaymentMethod = Schema.Literals([
  "qris",
  "card",
  "debit",
  "va/bca",
  "va/bni",
  "va/bri",
  "va/mandiri",
  "va/permata",
  "ewallet/gopay",
  "ewallet/shopeepay",
  "ewallet/dana",
  "outlet/alfamart",
])
export type PaymentMethod = typeof PaymentMethod.Type

export const RefundCause = Schema.Literals(["cancelled", "late_payment", "double_payment", "deposit", "guarantee", "esim_failed"])
export type RefundCause = typeof RefundCause.Type

export const RefundState = Schema.Literals(["needs_account", "ready", "sent"])
export type RefundState = typeof RefundState.Type

export const Refund = Schema.Struct({
  id: Schema.String,
  cause: RefundCause,
  amount: Schema.Int,
  state: RefundState,
  createdAt: Schema.Number,
  sentAt: Schema.NullOr(Schema.Number),
})
export type Refund = typeof Refund.Type

export const DepositState = Schema.Literals(["held", "refunding", "refunded", "forfeited"])
export type DepositState = typeof DepositState.Type

export const Deposit = Schema.Struct({
  state: DepositState,
  amount: Schema.Int,
  fee: Schema.Int,
  charge: Schema.Int,
})
export type Deposit = typeof Deposit.Type

export const InvoiceLine = Schema.Struct({
  code: Schema.Literals(["rental", "plan", "delivery", "discount"]),
  text: Schema.String,
  amount: Schema.Int,
})
export type InvoiceLine = typeof InvoiceLine.Type

export const CreditNote = Schema.Struct({ number: Schema.String, amount: Schema.Int, cause: RefundCause, issuedAt: Schema.Number })
export type CreditNote = typeof CreditNote.Type

export const Invoice = Schema.Struct({
  number: Schema.String,
  orderCode: Schema.String,
  issuedAt: Schema.Number,
  customer: Schema.Struct({ name: Schema.String, email: Schema.String }),
  lines: Schema.Array(InvoiceLine),
  charge: Schema.Int,
  deposit: Schema.Int,
  total: Schema.Int,
  paymentMethod: PaymentMethod,
  credits: Schema.Array(CreditNote),
})
export type Invoice = typeof Invoice.Type
