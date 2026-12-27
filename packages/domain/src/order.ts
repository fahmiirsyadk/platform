import { Schema } from "effect"
import { IsoDate } from "./date.ts"
import { Language } from "./language.ts"
import { OrderStatus } from "./lifecycle.ts"
import { Deposit, PaymentMethod, Refund } from "./money.ts"
import { Plan } from "./product.ts"

const text = (test: (value: string) => boolean, message: string) =>
  Schema.String.pipe(Schema.check(Schema.makeFilter((value: string) => test(value) || message)))

const idPhone = text(
  (v) => /^(\+?62|0)8\d{7,12}$/.test(v.replace(/[\s-]/g, "")),
  "Pakai nomor Indonesia, contoh 812 3456 7890",
)

export const AddressKind = Schema.Literals(["rumah", "kantor", "lainnya"])
export type AddressKind = typeof AddressKind.Type

export const Address = Schema.Struct({
  kind: AddressKind,
  name: text((v) => v.trim().length > 1, "Isi nama penerima"),
  phone: idPhone,
  province: text((v) => v.trim().length > 2, "Pilih provinsinya"),
  city: text((v) => v.trim().length > 1, "Pilih kota atau kabupaten"),
  district: text((v) => v.trim().length > 1, "Pilih kecamatannya"),
  village: text((v) => v.trim().length > 1, "Pilih kelurahannya"),
  postal: text((v) => /^\d{5}$/.test(v.trim()), "Kode pos terdiri dari 5 angka"),
  street: text((v) => v.trim().length > 4, "Tulis jalan dan nomornya"),
  note: Schema.String,
})
export type Address = typeof Address.Type

export const RefundAccount = Schema.Struct({
  bank: text((v) => v.trim().length > 1, "Pilih banknya"),
  number: text((v) => /^\d{6,18}$/.test(v.replace(/[\s-]/g, "")), "Isi nomor rekening, minimal 6 angka"),
  owner: text((v) => v.trim().length > 1, "Isi nama pemilik rekening"),
})
export type RefundAccount = typeof RefundAccount.Type

const PickupTime = Schema.String.pipe(Schema.check(Schema.isPattern(/^([01]\d|2[0-3]):00$/)))

export const Delivery = Schema.Union([
  Schema.Struct({ method: Schema.Literal("courier"), address: Address }),
  Schema.Struct({ method: Schema.Literal("booth"), boothId: Schema.String, date: Schema.optional(IsoDate), time: Schema.optional(PickupTime) }),
  Schema.Struct({ method: Schema.Literal("office"), date: Schema.optional(IsoDate), time: Schema.optional(PickupTime) }),
  Schema.Struct({ method: Schema.Literal("email") }),
])
export type Delivery = typeof Delivery.Type

export const Customer = Schema.Struct({
  name: text((v) => v.trim().length > 1, "Isi nama lengkapnya"),
  email: text((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Periksa lagi alamat emailnya"),
  whatsapp: idPhone,
})
export type Customer = typeof Customer.Type

export const maxPeople = 16

export const Selection = Schema.Struct({
  destination: Schema.String,
  planId: Schema.String,
  quantity: Schema.Int.pipe(Schema.check(Schema.isBetween({ minimum: 1, maximum: maxPeople }))),
  start: Schema.optional(IsoDate),
  end: Schema.optional(IsoDate),
  vouchers: Schema.optional(Schema.Array(Schema.String)),
})
export type Selection = typeof Selection.Type

const PriceLineSchema = Schema.Struct({
  code: Schema.Literals(["rental", "plan", "delivery", "discount", "deposit"]),
  amount: Schema.Int,
})

export const Quote = Schema.Struct({
  lines: Schema.Array(PriceLineSchema),
  charge: Schema.Int,
  deposit: Schema.Int,
  total: Schema.Int,
  days: Schema.Int,
})
export type Quote = typeof Quote.Type

export const OrderEvent = Schema.Struct({ status: OrderStatus, at: Schema.Number })
export type OrderEvent = typeof OrderEvent.Type

const { String: plain } = Schema

const SeenDelivery = Schema.Union([
  Schema.Struct({ method: Schema.Literal("courier"), address: Schema.Struct({ ...Address.fields, name: plain, phone: plain, street: plain }) }),
  Delivery.members[1],
  Delivery.members[2],
  Delivery.members[3],
])

export const simulatedPayCode = "SIMULASI"

export const orderCodeRules = { prefix: "RR-", length: 10 } as const

export const typedOrderCode = (typed: string): string => {
  const { length } = orderCodeRules
  const code = typed
    .toUpperCase()
    .replace(/^\s*RR\s*-/, "")
    .replace(/[^A-Z0-9]/g, "")
  if (!code.startsWith("RR")) return code.slice(0, length)
  return code.length < length + 2 ? code : code.slice(2, length + 2)
}

export const Order = Schema.Struct({
  code: Schema.String,
  selection: Selection,
  plan: Plan,
  delivery: SeenDelivery,
  customer: Schema.Struct({ name: plain, email: plain, whatsapp: plain }),
  paymentMethod: PaymentMethod,
  quote: Quote,
  status: OrderStatus,
  events: Schema.Array(OrderEvent),
  createdAt: Schema.Number,
  payBefore: Schema.Number,
  payLink: Schema.NullOr(Schema.String),
  payCode: Schema.NullOr(Schema.String),
  refund: Schema.optional(Schema.Struct({ bank: plain, number: plain, owner: plain })),
  refunds: Schema.Array(Refund),
  deposit: Schema.NullOr(Deposit),
  invoice: Schema.NullOr(Schema.String),
  shipment: Schema.NullOr(Schema.String),
  returnProof: Schema.optional(Schema.Struct({ receipt: Schema.String, date: IsoDate })),
  esims: Schema.Array(Schema.String),
  language: Schema.optional(Language),
})
export type Order = typeof Order.Type
