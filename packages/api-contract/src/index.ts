import {
  Account,
  AuditEntry,
  Catalog,
  CatalogEntry,
  CatalogInvalid,
  MediaFile,
  MediaNotFound,
  MediaRefused,
  CodeInvalid,
  CodeNotSent,
  CodeTooSoon,
  ContactChannel,
  ContactInvalid,
  Customer,
  Delivery,
  DeliveryUnavailable,
  FinanceEntry,
  FinanceInvoice,
  FinancePeriod,
  FinanceRange,
  FinanceSummary,
  OperationsSummary,
  GatewayUnavailable,
  InvalidDates,
  InvalidTransition,
  Language,
  Invoice,
  InvoiceNotFound,
  MessageBoard,
  MessageNotFailed,
  MessageTemplate,
  NotSigned,
  NotSignedIn,
  NotStaff,
  Order,
  OrderConflict,
  OrderNotFound,
  OrderRateLimited,
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  RefundAccount,
  RefundAccountRequired,
  RefundNotFound,
  PlanNotFound,
  PriceChanged,
  Quote,
  Selection,
  Staff,
  StaffAction,
  StaffOrder,
  StaffRefund,
  StockUnavailable,
  SupportAnswer,
  SupportBoard,
  SupportBusy,
  SupportMoved,
  SupportReport,
  SupportThread,
  TeamChange,
  TeamMember,
  TeamRefused,
  Trouble,
  Unit,
  UnitNotHome,
  UnitState,
  VoucherInvalid,
} from "@rent/domain"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"

export const QuoteResponse = Schema.Struct({
  quote: Quote,
  available: Schema.NullOr(Schema.Int),
})

export const CreateOrder = Schema.Struct({
  idempotencyKey: Schema.String,
  selection: Selection,
  delivery: Delivery,
  customer: Customer,
  paymentMethod: PaymentMethod,
  refund: Schema.optional(RefundAccount),
  expectedTotal: Schema.Int,
  language: Schema.optional(Language),
})
export type CreateOrder = typeof CreateOrder.Type

const selectionErrors = [PlanNotFound, InvalidDates, VoucherInvalid] as const
const code = { code: Schema.String }
const receiptText = Schema.String.pipe(Schema.check(Schema.makeFilter((value: string) => value.trim().length >= 5 || "Nomor resi minimal 5 karakter")))
const unitIdText = Schema.String.pipe(Schema.check(Schema.makeFilter((value: string) => value.trim().length > 0 || "Isi nomor serinya")))

export class PricingGroup extends HttpApiGroup.make("pricing")
  .add(
    HttpApiEndpoint.post("quote", "/quotes", {
      payload: Selection,
      success: QuoteResponse,
      error: selectionErrors,
    }),
  )
  .add(HttpApiEndpoint.get("methods", "/payment-methods", { success: Schema.Array(PaymentMethod) })) {}

export class CatalogGroup extends HttpApiGroup.make("catalog").add(HttpApiEndpoint.get("current", "/catalog", { success: Catalog })) {}

const imageBytes = Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array())

export class MediaGroup extends HttpApiGroup.make("media").add(HttpApiEndpoint.get("open", "/media/:id", { params: { id: Schema.String }, success: imageBytes, error: MediaNotFound })) {}

export const StaffCatalog = Schema.Struct({ version: Schema.Int, entries: Schema.Array(CatalogEntry) })
export type StaffCatalog = typeof StaffCatalog.Type

export const SaveCatalogEntry = Schema.Struct({
  entry: CatalogEntry,
  isNew: Schema.Boolean,
})

export class OrdersGroup extends HttpApiGroup.make("orders")
  .add(
    HttpApiEndpoint.post("create", "/", {
      payload: CreateOrder,
      success: Order,
      error: [...selectionErrors, StockUnavailable, DeliveryUnavailable, PriceChanged, RefundAccountRequired, OrderConflict, OrderRateLimited, GatewayUnavailable],
    }),
    HttpApiEndpoint.get("get", "/:code", { params: code, success: Order, error: OrderNotFound }),
    HttpApiEndpoint.post("confirmPayment", "/:code/confirm-payment", {
      params: code,
      success: Order,
      error: [OrderNotFound, GatewayUnavailable],
    }),
    HttpApiEndpoint.post("submitReturn", "/:code/return-proof", {
      params: code,
      payload: Schema.Struct({ receipt: receiptText }),
      success: Order,
      error: [NotSignedIn, OrderNotFound, InvalidTransition],
    }),
    HttpApiEndpoint.post("cancel", "/:code/cancel", { params: code, success: Order, error: [NotSignedIn, OrderNotFound, InvalidTransition] }),
    HttpApiEndpoint.post("setRefundAccount", "/:code/refund-account", {
      params: code,
      payload: RefundAccount,
      success: Order,
      error: [NotSignedIn, OrderNotFound, RefundNotFound],
    }),
    HttpApiEndpoint.get("support", "/:code/support", { params: code, success: SupportThread, error: OrderNotFound }),
    HttpApiEndpoint.post("reportProblem", "/:code/support", { params: code, payload: SupportReport, success: SupportThread, error: [OrderNotFound, SupportBusy] }),
    HttpApiEndpoint.get("invoice", "/:code/invoice", { params: code, success: Invoice, error: [OrderNotFound, InvoiceNotFound] }),
  )
  .prefix("/orders") {}

export const DailyReport = Schema.Struct({
  date: Schema.String,
  paidOrders: Schema.Int,
  sales: Schema.Int,
  toPrepare: Schema.Int,
  toReceive: Schema.Int,
  toInspect: Schema.Int,
  overdue: Schema.Int,
  refundsReady: Schema.Int,
  unitsHome: Schema.Int,
  unitsTotal: Schema.Int,
  messagesFailed: Schema.Int,
  supportWaiting: Schema.Int,
})
export type DailyReport = typeof DailyReport.Type

export const CodeSent = Schema.Struct({ contact: Schema.String, channel: ContactChannel })

export class AccountGroup extends HttpApiGroup.make("account")
  .add(
    HttpApiEndpoint.get("me", "/me", { success: Schema.NullOr(Account) }),
    HttpApiEndpoint.get("orders", "/orders", { success: Schema.Array(OrderSummary), error: NotSignedIn }),
    HttpApiEndpoint.post("requestCode", "/code", {
      payload: Schema.Struct({ contact: Schema.String, language: Schema.optional(Language) }),
      success: CodeSent,
      error: [ContactInvalid, CodeTooSoon, CodeNotSent],
    }),
    HttpApiEndpoint.post("signIn", "/session", {
      payload: Schema.Struct({ contact: Schema.String, code: Schema.String }),
      success: Account,
      error: [ContactInvalid, CodeInvalid],
    }),
    HttpApiEndpoint.post("saveProfile", "/profile", { payload: Customer, success: Account, error: NotSignedIn }),
    HttpApiEndpoint.delete("signOut", "/session"),
  )
  .prefix("/account") {}

export class WebhooksGroup extends HttpApiGroup.make("webhooks")
  .add(
    HttpApiEndpoint.post("sumopod", "/sumopod", {
      headers: { "svix-id": Schema.String, "svix-timestamp": Schema.String, "svix-signature": Schema.String },
      payload: Schema.String.pipe(HttpApiSchema.asText({ contentType: "application/json" })),
      success: Schema.Struct({ received: Schema.Boolean }),
      error: NotSigned,
    }),
  )
  .prefix("/webhooks") {}

export const OutgoingMessage = Schema.Struct({
  id: Schema.String,
  template: MessageTemplate,
  channel: ContactChannel,
  to: Schema.String,
  subject: Schema.String,
  text: Schema.String,
  html: Schema.String,
})
export type OutgoingMessage = typeof OutgoingMessage.Type

const messageId = { id: Schema.String }
const internalKey = { "x-reroute-key": Schema.String }

export class InternalGroup extends HttpApiGroup.make("internal")
  .add(
    HttpApiEndpoint.get("message", "/messages/:id", { params: messageId, headers: internalKey, success: Schema.NullOr(OutgoingMessage), error: NotStaff }),
    HttpApiEndpoint.post("messageSent", "/messages/:id/sent", { params: messageId, headers: internalKey, error: NotStaff }),
    HttpApiEndpoint.post("messageFailed", "/messages/:id/failed", { params: messageId, headers: internalKey, error: NotStaff }),
    HttpApiEndpoint.get("report", "/report", { headers: internalKey, success: DailyReport, error: NotStaff }),
    HttpApiEndpoint.get("financeEntries", "/finance-entries", { headers: internalKey, query: FinancePeriod.fields, success: Schema.Array(FinanceEntry), error: NotStaff }),
  )
  .prefix("/internal") {}

export class StaffGroup extends HttpApiGroup.make("staff")
  .add(
    HttpApiEndpoint.get("me", "/me", { success: Schema.NullOr(Staff) }),
    HttpApiEndpoint.get("orders", "/orders", {
      query: { status: Schema.optional(OrderStatus), search: Schema.optional(Schema.String) },
      success: Schema.Array(StaffOrder),
      error: NotStaff,
    }),
    HttpApiEndpoint.get("order", "/orders/:code", { params: code, success: Order, error: [NotStaff, OrderNotFound] }),
    HttpApiEndpoint.post("act", "/orders/:code/act", {
      params: code,
      payload: StaffAction,
      success: Order,
      error: [NotStaff, OrderNotFound, InvalidTransition, UnitNotHome],
    }),
    HttpApiEndpoint.get("refunds", "/refunds", { success: Schema.Array(StaffRefund), error: NotStaff }),
    HttpApiEndpoint.post("refundSent", "/refunds/:id/sent", {
      params: messageId,
      payload: Schema.Struct({ proof: Schema.String }),
      success: StaffRefund,
      error: [NotStaff, RefundNotFound],
    }),
    HttpApiEndpoint.get("units", "/units", { success: Schema.Array(Unit), error: NotStaff }),
    HttpApiEndpoint.post("addUnit", "/units", { payload: Schema.Struct({ id: unitIdText, tier: Unit.fields.tier }), success: Unit, error: NotStaff }),
    HttpApiEndpoint.post("setUnit", "/units/:id", { params: messageId, payload: Schema.Struct({ state: UnitState }), success: Unit, error: [NotStaff, UnitNotHome] }),
    HttpApiEndpoint.get("report", "/report", { success: DailyReport, error: NotStaff }),
    HttpApiEndpoint.get("operations", "/operations", { success: OperationsSummary, error: NotStaff }),
    HttpApiEndpoint.get("support", "/support", { success: SupportBoard, error: NotStaff }),
    HttpApiEndpoint.post("answerSupport", "/support/:code/answer", { params: code, payload: SupportAnswer, success: SupportBoard, error: [NotStaff, SupportMoved] }),
    HttpApiEndpoint.post("closeSupport", "/support/:code/close", { params: code, payload: Schema.Struct({ after: Schema.String }), success: SupportBoard, error: [NotStaff, SupportMoved] }),
    HttpApiEndpoint.get("finance", "/finance", { query: { range: FinanceRange }, success: FinanceSummary, error: NotStaff }),
    HttpApiEndpoint.get("invoices", "/invoices", { query: { range: FinanceRange }, success: Schema.Array(FinanceInvoice), error: NotStaff }),
    HttpApiEndpoint.get("catalog", "/catalog", { success: StaffCatalog, error: NotStaff }),
    HttpApiEndpoint.post("saveCatalog", "/catalog", {
      payload: SaveCatalogEntry,
      success: Schema.Struct({ version: Schema.Int }),
      error: [NotStaff, CatalogInvalid],
    }),
    HttpApiEndpoint.get("media", "/media", { success: Schema.Array(MediaFile), error: NotStaff }),
    HttpApiEndpoint.post("addMedia", "/media", { payload: imageBytes, success: MediaFile, error: [NotStaff, MediaRefused] }),
    HttpApiEndpoint.get("troubles", "/troubles", { success: Schema.Array(Trouble), error: NotStaff }),
    HttpApiEndpoint.get("team", "/team", { success: Schema.Array(TeamMember), error: NotStaff }),
    HttpApiEndpoint.post("saveMember", "/team", { payload: TeamChange, success: TeamMember, error: [NotStaff, ContactInvalid, TeamRefused] }),
    HttpApiEndpoint.post("removeMember", "/team/remove", { payload: Schema.Struct({ contact: Schema.String }), error: [NotStaff, TeamRefused] }),
    HttpApiEndpoint.get("audit", "/audit", { query: { range: FinanceRange }, success: Schema.Array(AuditEntry), error: NotStaff }),
    HttpApiEndpoint.get("messages", "/messages", { success: MessageBoard, error: NotStaff }),
    HttpApiEndpoint.post("resendMessage", "/messages/:id/resend", { params: messageId, error: [NotStaff, MessageNotFailed] }),
  )
  .prefix("/staff") {}

export class SandboxGroup extends HttpApiGroup.make("sandbox")
  .add(
    HttpApiEndpoint.get("state", "/state", { success: Schema.Struct({ open: Schema.Boolean }) }),
    HttpApiEndpoint.post("pay", "/payments/:code/pay", { params: code, success: Order, error: OrderNotFound }),
    HttpApiEndpoint.post("advance", "/orders/:code/advance", {
      params: code,
      success: Order,
      error: [OrderNotFound, InvalidTransition],
    }),
    HttpApiEndpoint.post("inbox", "/inbox", {
      payload: Schema.Struct({ contact: Schema.String }),
      success: Schema.Struct({ code: Schema.NullOr(Schema.String) }),
    }),
  )
  .prefix("/sandbox") {}

export class RentApi extends HttpApi.make("rent-api")
  .add(CatalogGroup)
  .add(MediaGroup)
  .add(PricingGroup)
  .add(OrdersGroup)
  .add(AccountGroup)
  .add(WebhooksGroup)
  .add(InternalGroup)
  .add(StaffGroup)
  .add(SandboxGroup)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "Reroute API" })) {}
