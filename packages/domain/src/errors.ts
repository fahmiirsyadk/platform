import { Schema } from "effect"
import { OrderStatus } from "./lifecycle.ts"

export class PlanNotFound extends Schema.TaggedError<PlanNotFound>()(
  "PlanNotFound",
  { destination: Schema.String, planId: Schema.String },
  { httpApiStatus: 404 },
) {}

export class InvalidDates extends Schema.TaggedError<InvalidDates>()(
  "InvalidDates",
  { reason: Schema.Literals(["missing", "too_soon", "too_short", "too_long"]) },
  { httpApiStatus: 422 },
) {}

export class StockUnavailable extends Schema.TaggedError<StockUnavailable>()(
  "StockUnavailable",
  { available: Schema.Int },
  { httpApiStatus: 409 },
) {}

export class VoucherInvalid extends Schema.TaggedError<VoucherInvalid>()(
  "VoucherInvalid",
  { code: Schema.String },
  { httpApiStatus: 422 },
) {}

export class DeliveryUnavailable extends Schema.TaggedError<DeliveryUnavailable>()(
  "DeliveryUnavailable",
  { reason: Schema.Literals(["too_late", "wrong_method", "unknown_booth", "wrong_date", "wrong_time"]) },
  { httpApiStatus: 422 },
) {}

export class PriceChanged extends Schema.TaggedError<PriceChanged>()(
  "PriceChanged",
  { total: Schema.Int },
  { httpApiStatus: 409 },
) {}

export class RefundAccountRequired extends Schema.TaggedError<RefundAccountRequired>()(
  "RefundAccountRequired",
  {},
  { httpApiStatus: 422 },
) {}

export class OrderConflict extends Schema.TaggedError<OrderConflict>()(
  "OrderConflict",
  {},
  { httpApiStatus: 409 },
) {}

export class OrderRateLimited extends Schema.TaggedError<OrderRateLimited>()(
  "OrderRateLimited",
  {},
  { httpApiStatus: 429 },
) {}

export class NotSigned extends Schema.TaggedError<NotSigned>()("NotSigned", {}, { httpApiStatus: 401 }) {}

export class OrderNotFound extends Schema.TaggedError<OrderNotFound>()(
  "OrderNotFound",
  { code: Schema.String },
  { httpApiStatus: 404 },
) {}

export class InvalidTransition extends Schema.TaggedError<InvalidTransition>()(
  "InvalidTransition",
  { from: OrderStatus, to: OrderStatus },
  { httpApiStatus: 409 },
) {}

export class GatewayUnavailable extends Schema.TaggedError<GatewayUnavailable>()(
  "GatewayUnavailable",
  {},
  { httpApiStatus: 503 },
) {}

export class ContactInvalid extends Schema.TaggedError<ContactInvalid>()("ContactInvalid", {}, { httpApiStatus: 422 }) {}

export class CodeNotSent extends Schema.TaggedError<CodeNotSent>()("CodeNotSent", {}, { httpApiStatus: 503 }) {}

export class CodeTooSoon extends Schema.TaggedError<CodeTooSoon>()(
  "CodeTooSoon",
  { seconds: Schema.Int },
  { httpApiStatus: 429 },
) {}

export class CodeInvalid extends Schema.TaggedError<CodeInvalid>()(
  "CodeInvalid",
  { left: Schema.Int },
  { httpApiStatus: 422 },
) {}

export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()("NotSignedIn", {}, { httpApiStatus: 401 }) {}

export class MediaRefused extends Schema.TaggedError<MediaRefused>()("MediaRefused", { reason: Schema.Literals(["type", "size"]) }, { httpApiStatus: 422 }) {}

export class MediaNotFound extends Schema.TaggedError<MediaNotFound>()("MediaNotFound", {}, { httpApiStatus: 404 }) {}

export class CatalogInvalid extends Schema.TaggedError<CatalogInvalid>()("CatalogInvalid", { reason: Schema.String }, { httpApiStatus: 422 }) {}

export class NotStaff extends Schema.TaggedError<NotStaff>()("NotStaff", {}, { httpApiStatus: 403 }) {}

export class InvoiceNotFound extends Schema.TaggedError<InvoiceNotFound>()("InvoiceNotFound", { code: Schema.String }, { httpApiStatus: 404 }) {}

export class RefundNotFound extends Schema.TaggedError<RefundNotFound>()("RefundNotFound", {}, { httpApiStatus: 404 }) {}

export class UnitNotHome extends Schema.TaggedError<UnitNotHome>()("UnitNotHome", {}, { httpApiStatus: 409 }) {}

export class MessageNotFailed extends Schema.TaggedError<MessageNotFailed>()("MessageNotFailed", {}, { httpApiStatus: 409 }) {}

export class TeamRefused extends Schema.TaggedError<TeamRefused>()("TeamRefused", { reason: Schema.Literals(["exists", "missing", "last_admin"]) }, { httpApiStatus: 409 }) {}

export class SupportBusy extends Schema.TaggedError<SupportBusy>()("SupportBusy", {}, { httpApiStatus: 429 }) {}

export class SupportMoved extends Schema.TaggedError<SupportMoved>()("SupportMoved", {}, { httpApiStatus: 409 }) {}
