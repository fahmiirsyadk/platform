import { Schema } from "effect"
import type { OrderStatus } from "./lifecycle.ts"
import type { ProductKind } from "./product.ts"

export const SupportTopic = Schema.Literals(["connection", "delivery", "return", "money", "other"])
export type SupportTopic = typeof SupportTopic.Type

export const supportTopics: Record<ProductKind, ReadonlyArray<SupportTopic>> = {
  wifi: ["connection", "delivery", "return", "money", "other"],
  esim: ["connection", "money", "other"],
  sim: ["connection", "delivery", "money", "other"],
}

const beforeUse: ReadonlyArray<OrderStatus> = ["paid", "preparing", "shipped", "ready_for_pickup"]
const goingBack: ReadonlyArray<OrderStatus> = ["return_due", "overdue", "return_in_transit", "received", "damaged_or_lost"]
const aboutMoney: ReadonlyArray<OrderStatus> = ["awaiting_payment", "expired", "cancelled"]

export function likelyTopic(kind: ProductKind, status: OrderStatus): SupportTopic {
  const guess: SupportTopic = aboutMoney.includes(status) ? "money" : beforeUse.includes(status) ? "delivery" : goingBack.includes(status) ? "return" : "connection"
  return supportTopics[kind].includes(guess) ? guess : "connection"
}

export const supportRules = {
  shortest: 10,
  longest: 1000,
  unanswered: 5,
} as const

const words = (shortest: number, message: string) =>
  Schema.String.pipe(
    Schema.check(Schema.makeFilter((value: string) => (value.trim().length < shortest ? message : value.trim().length > supportRules.longest ? `Paling banyak ${supportRules.longest} huruf` : true))),
  )

export const SupportReport = Schema.Struct({
  topic: SupportTopic,
  text: words(supportRules.shortest, "Ceritakan kendalanya, paling sedikit 10 huruf"),
})
export type SupportReport = typeof SupportReport.Type

export const SupportAnswer = Schema.Struct({
  text: words(2, "Tulis jawabannya"),
  after: Schema.String,
})
export type SupportAnswer = typeof SupportAnswer.Type

export const SupportNote = Schema.Struct({
  id: Schema.String,
  from: Schema.Literals(["customer", "staff"]),
  topic: Schema.NullOr(SupportTopic),
  text: Schema.String,
  at: Schema.Number,
})
export type SupportNote = typeof SupportNote.Type

export const SupportState = Schema.Literals(["waiting", "answered", "closed"])
export type SupportState = typeof SupportState.Type

export const SupportThread = Schema.Struct({
  state: Schema.NullOr(SupportState),
  notes: Schema.NullOr(Schema.Array(SupportNote)),
})
export type SupportThread = typeof SupportThread.Type

export const SupportCase = Schema.Struct({
  orderCode: Schema.String,
  customer: Schema.String,
  state: SupportState,
  since: Schema.Number,
  notes: Schema.Array(Schema.Struct({ ...SupportNote.fields, by: Schema.NullOr(Schema.String) })),
})
export type SupportCase = typeof SupportCase.Type

export const SupportBoard = Schema.Struct({
  waiting: Schema.Int,
  oldest: Schema.NullOr(Schema.Number),
  answered: Schema.Int,
  cases: Schema.Array(SupportCase),
})
export type SupportBoard = typeof SupportBoard.Type
