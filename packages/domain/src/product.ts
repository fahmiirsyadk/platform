import { Schema } from "effect"

export const ProductKind = Schema.Literals(["wifi", "esim", "sim"])
export type ProductKind = typeof ProductKind.Type

export const WifiTier = Schema.Literals(["savvy", "plus", "ultra"])
export type WifiTier = typeof WifiTier.Type

export const WifiPlan = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("wifi"),
  tier: WifiTier,
  area: Schema.optional(Schema.String),
  dailyMb: Schema.optional(Schema.Int),
  pricePerDay: Schema.Int,
  deposit: Schema.Int,
  maxDevices: Schema.Int,
})
export type WifiPlan = typeof WifiPlan.Type

export const DataPlan = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["esim", "sim"]),
  tier: Schema.optional(Schema.Literals(["go", "max", "ultra"])),
  area: Schema.optional(Schema.String),
  data: Schema.Literals(["daily", "fixed", "unlimited"]),
  gb: Schema.Number,
  days: Schema.Int,
  price: Schema.Int,
  tiktok: Schema.optional(Schema.Literals(["none", "ios", "ios17"])),
  operator: Schema.optional(Schema.String),
  speedAfter: Schema.optional(Schema.String),
  hotspotGb: Schema.optional(Schema.Int),
})
export type DataPlan = typeof DataPlan.Type

export const Plan = Schema.Union([WifiPlan, DataPlan])
export type Plan = typeof Plan.Type

export const rentalRules = {
  minDays: 3,
  leadDays: 3,
  maxDays: 90,
  maxUnits: 5,
  returnGraceDays: 2,
  pickupLeadDays: 2,
  courierLeadDays: 7,
  turnaroundDays: 3,
  lostAfterDays: 14,
  lateFeePerDay: 50_000,
  depositRefundWorkingDays: 3,
  paymentWindowMinutes: 60,
} as const
