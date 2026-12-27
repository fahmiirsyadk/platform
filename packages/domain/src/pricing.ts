import { type IsoDate, addDays, daysBetween, rentalDays } from "./date.ts"
import type { PaymentMethod } from "./money.ts"
import { type Plan, rentalRules } from "./product.ts"

interface PriceLine {
  readonly code: "rental" | "plan" | "delivery" | "discount" | "deposit"
  readonly amount: number
}

export interface PriceBreakdown {
  readonly lines: ReadonlyArray<PriceLine>
  readonly charge: number
  readonly deposit: number
  readonly total: number
  readonly days: number
}

export interface Voucher {
  readonly code: string
  readonly percent: number
  readonly maxDiscount: number
}

interface PriceInput {
  readonly plan: Plan
  readonly quantity: number
  readonly start?: IsoDate | undefined
  readonly end?: IsoDate | undefined
  readonly deliveryFee: number
  readonly vouchers?: ReadonlyArray<Voucher> | undefined
}

export const discountOf = (base: number, { percent, maxDiscount }: Voucher): number => Math.min(Math.floor((base * percent) / 100), maxDiscount)

export function priceOf(input: PriceInput): PriceBreakdown {
  const { plan, quantity, start, end, deliveryFee, vouchers = [] } = input
  const days =
    plan.kind === "wifi" ? (start && end ? Math.max(rentalDays(start, end), 0) : 0) : plan.days
  const base =
    plan.kind === "wifi" ? plan.pricePerDay * days * quantity : plan.price * quantity
  const deposit = plan.kind === "wifi" ? plan.deposit * quantity : 0
  const discount = Math.min(base, vouchers.reduce((sum, voucher) => sum + discountOf(base, voucher), 0))

  const lines: Array<PriceLine> = [{ code: plan.kind === "wifi" ? "rental" : "plan", amount: base }]
  if (plan.kind !== "esim") lines.push({ code: "delivery", amount: deliveryFee })
  if (discount > 0) lines.push({ code: "discount", amount: -discount })
  if (deposit > 0) lines.push({ code: "deposit", amount: deposit })

  const charge = base + deliveryFee - discount
  return { lines, charge, deposit, total: charge + deposit, days }
}

export function quoteFor(method: PaymentMethod, quote: PriceBreakdown): PriceBreakdown {
  if (method !== "card" || quote.deposit === 0) return quote
  return {
    ...quote,
    lines: quote.lines.map((line) => (line.code === "deposit" ? { ...line, amount: 0 } : line)),
    deposit: 0,
    total: quote.charge,
  }
}

export function returnDeadline(end: IsoDate): IsoDate {
  return addDays(end, rentalRules.returnGraceDays)
}

export function lateFee(end: IsoDate, proofOrToday: IsoDate): number {
  const late = daysBetween(returnDeadline(end), proofOrToday)
  return Math.max(late, 0) * rentalRules.lateFeePerDay
}

export function depositRefund(deposit: number, fee: number): number {
  return Math.max(deposit - fee, 0)
}
