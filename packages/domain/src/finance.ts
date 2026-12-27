import { Schema } from "effect"
import { IsoDate } from "./date.ts"
import { ProductKind } from "./product.ts"

export const FinanceRange = Schema.Literals(["7", "30", "90"])
export type FinanceRange = typeof FinanceRange.Type

export const Tally = Schema.Struct({ count: Schema.Int, amount: Schema.Int })
export type Tally = typeof Tally.Type

export const FinanceDay = Schema.Struct({ date: Schema.String, orders: Schema.Int, invoiced: Schema.Int, credited: Schema.Int })
export type FinanceDay = typeof FinanceDay.Type

export const FinanceSummary = Schema.Struct({
  days: Schema.Array(FinanceDay),
  before: Schema.Struct({ orders: Schema.Int, sales: Schema.Int }),
  refundsReady: Tally,
  refundsWaiting: Tally,
  depositsHeld: Tally,
})
export type FinanceSummary = typeof FinanceSummary.Type

export const FinanceInvoice = Schema.Struct({
  number: Schema.String,
  orderCode: Schema.String,
  issuedAt: Schema.Number,
  customer: Schema.String,
  kind: ProductKind,
  charge: Schema.Int,
  deposit: Schema.Int,
  credited: Schema.Int,
})
export type FinanceInvoice = typeof FinanceInvoice.Type

export const FinancePeriod = Schema.Struct({ from: IsoDate, to: IsoDate })
export type FinancePeriod = typeof FinancePeriod.Type

export const FinanceEntry = Schema.Struct({
  date: Schema.String,
  time: Schema.String,
  kind: Schema.Literals(["payment", "extra_payment", "credit_note", "deposit_kept", "refund"]),
  number: Schema.NullOr(Schema.String),
  orderCode: Schema.String,
  product: ProductKind,
  sales: Schema.Int,
  deposit: Schema.Int,
  kept: Schema.Int,
  received: Schema.Int,
  sent: Schema.Int,
})
export type FinanceEntry = typeof FinanceEntry.Type
