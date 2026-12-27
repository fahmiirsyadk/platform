import { Schema } from "effect"
import { WifiTier } from "./product.ts"
import { OrderSummary, readContact } from "./account.ts"
import { Refund, RefundCause } from "./money.ts"

export const StaffRole = Schema.Literals(["admin", "operations", "finance", "content"])
export type StaffRole = typeof StaffRole.Type

export const Staff = Schema.Struct({ contact: Schema.String, name: Schema.String, role: StaffRole })
export type Staff = typeof Staff.Type

export const TeamMember = Schema.Struct({ ...Staff.fields, lastSignIn: Schema.NullOr(Schema.Number) })
export type TeamMember = typeof TeamMember.Type

const typed = (test: (value: string) => boolean, message: string) => Schema.String.pipe(Schema.check(Schema.makeFilter((value: string) => test(value) || message)))

export const TeamChange = Schema.Struct({
  contact: typed((v) => readContact(v) !== undefined, "Isi email atau nomor WhatsApp yang benar"),
  name: typed((v) => v.trim().length > 1, "Isi namanya"),
  role: StaffRole,
  isNew: Schema.Boolean,
})
export type TeamChange = typeof TeamChange.Type

export const AuditAction = Schema.Literals([
  "prepare", "ship", "ready", "handover", "receive", "reject_return", "inspect", "issue_esim", "cancel",
  "refund_sent", "add_unit", "set_unit", "add_catalog", "save_catalog", "add_media", "resend_message",
  "add_staff", "save_staff", "remove_staff", "sign_in", "answer_support", "close_support",
])
export type AuditAction = typeof AuditAction.Type

export const AuditEntry = Schema.Struct({
  id: Schema.String,
  at: Schema.Number,
  staff: Schema.String,
  name: Schema.NullOr(Schema.String),
  action: AuditAction,
  target: Schema.String,
  detail: Schema.Unknown,
})
export type AuditEntry = typeof AuditEntry.Type

export const StaffAction = Schema.Union([
  Schema.Struct({ action: Schema.Literal("prepare") }),
  Schema.Struct({ action: Schema.Literal("ship"), receipt: typed((v) => v.trim().length > 0, "Isi nomor resinya") }),
  Schema.Struct({ action: Schema.Literal("ready") }),
  Schema.Struct({ action: Schema.Literal("handover") }),
  Schema.Struct({ action: Schema.Literal("receive") }),
  Schema.Struct({ action: Schema.Literal("reject_return") }),
  Schema.Struct({ action: Schema.Literal("inspect"), charge: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0))), note: Schema.String }),
  Schema.Struct({ action: Schema.Literal("issue_esim") }),
  Schema.Struct({ action: Schema.Literal("cancel"), note: Schema.String }),
])
export type StaffAction = typeof StaffAction.Type

export const UnitState = Schema.Literals(["home", "out", "repair", "lost"])
export type UnitState = typeof UnitState.Type

export const Unit = Schema.Struct({
  id: Schema.String,
  tier: WifiTier,
  state: UnitState,
  orderCode: Schema.NullOr(Schema.String),
})
export type Unit = typeof Unit.Type

export const StaffOrder = Schema.Struct({ ...OrderSummary.fields, customer: Schema.String, createdAt: Schema.Number })
export type StaffOrder = typeof StaffOrder.Type

export const StaffRefund = Schema.Struct({
  ...Refund.fields,
  cause: RefundCause,
  orderCode: Schema.String,
  account: Schema.NullOr(Schema.Struct({ bank: Schema.String, number: Schema.String, owner: Schema.String })),
})
export type StaffRefund = typeof StaffRefund.Type
