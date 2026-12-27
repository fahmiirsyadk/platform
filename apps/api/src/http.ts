import { RentApi } from "@rent/api-contract"
import { type Contact, InvoiceNotFound, NotSigned, NotSignedIn, NotStaff, type Order, OrderNotFound, type StaffRole, UnitNotHome, accountRules, happyPath, InvalidTransition, catalogId } from "@rent/domain"
import { Clock, Duration, Effect, Exit, Layer, Option } from "effect"
import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { HttpMiddleware, HttpRouter, HttpServerError, HttpServerRequest, HttpServerResponse } from "effect/http"
import { HttpApiBuilder, HttpApiSecurity } from "effect/http-api"
import { config } from "./config.ts"
import { healthPath, versionPath } from "./telemetry.ts"
import { OrderRateLimit } from "./rate-limit.ts"
import { Accounts, SandboxInbox } from "./modules/account/index.ts"
import { Billing } from "./modules/billing/index.ts"
import { CatalogStore } from "./modules/catalog/index.ts"
import { Finance } from "./modules/finance/index.ts"
import { Operations } from "./modules/operations/index.ts"
import { Fulfillment } from "./modules/fulfillment/index.ts"
import { Inventory } from "./modules/inventory/index.ts"
import { Media } from "./modules/media/index.ts"
import { Notifications } from "./modules/notification/index.ts"
import { OrderStore, Ordering } from "./modules/ordering/index.ts"
import { Ledger, PaymentGateway, SandboxPayments, sumopodPaymentId, sumopodSigned, sumopodSource } from "./modules/payment/index.ts"
import { Pricing } from "./modules/pricing/index.ts"
import { Rental } from "./modules/rental/index.ts"
import { StaffDesk } from "./modules/staff/index.ts"
import { Support } from "./modules/support/index.ts"
import { Watch } from "./modules/watch/index.ts"
import { matches, seenBy } from "./privacy.ts"
import { Database } from "./db/index.ts"

const summaryOf = ({ code, selection: { destination, start, end }, plan, quote, status }: Order) => ({ code, destination, plan, start, end, total: quote.total, status })

const session = HttpApiSecurity.apiKey({ key: "reroute_sesi", in: "cookie" })
const orderCookie = HttpApiSecurity.apiKey({ key: "reroute_pesanan", in: "cookie" })

const keepSession = (token: string, life: Duration.Duration) =>
  HttpApiBuilder.securitySetCookie(session, token, { httpOnly: true, path: "/", sameSite: "lax", secure: config.secureCookie, maxAge: life })

const token = Effect.map(HttpServerRequest.HttpServerRequest, (request) => request.cookies[session.key])
const orderProofRaw = Effect.map(HttpServerRequest.HttpServerRequest, (request) => request.cookies[orderCookie.key])

const clientIp = Effect.map(HttpServerRequest.HttpServerRequest, (request) => {
  const cf = request.headers["cf-connecting-ip"]?.trim()
  if (cf) return cf
  const forwarded = request.headers["x-forwarded-for"]?.split(",")[0]?.trim()
  if (forwarded) return forwarded
  return Option.getOrElse(request.remoteAddress, () => "local")
})

const cookieSecret = createHash("sha256").update(`reroute-order:${config.n8n.key || config.databaseUrl}`).digest()
const signOrder = (code: string) => createHmac("sha256", cookieSecret).update(code).digest("base64url")

const verifiedOrders = (raw: string | undefined): ReadonlyArray<string> => {
  if (!raw) return []
  const codes: Array<string> = []
  for (const part of raw.split(",")) {
    const dot = part.lastIndexOf(".")
    if (dot <= 0) continue
    const code = part.slice(0, dot)
    const expected = Buffer.from(signOrder(code))
    const given = Buffer.from(part.slice(dot + 1))
    if (given.length === expected.length && timingSafeEqual(given, expected)) codes.push(code)
  }
  return codes
}

const keepOrder = (existing: string | undefined, code: string) => {
  const codes = [...verifiedOrders(existing).filter((c) => c !== code), code].slice(-10)
  const value = codes.map((c) => `${c}.${signOrder(c)}`).join(",")
  return HttpApiBuilder.securitySetCookie(orderCookie, value, { httpOnly: true, path: "/", sameSite: "lax", secure: config.secureCookie, maxAge: Duration.days(accountRules.sessionDays) })
}

const sameKey = (given: string, expected: string): boolean => {
  if (expected === "") return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const CatalogHandlers = HttpApiBuilder.group(
  RentApi,
  "catalog",
  Effect.fn(function* (handlers) {
    const catalog = yield* CatalogStore
    return handlers.handleAll({
      current: Effect.fn(function* () {
        const data = yield* catalog.current
        const etag = `W/"catalog-${data.version}"`
        const request = yield* HttpServerRequest.HttpServerRequest
        const headers = { "cache-control": "public, max-age=15, stale-while-revalidate=60", etag }
        if (request.headers["if-none-match"] === etag) return HttpServerResponse.empty({ status: 304, headers })
        return HttpServerResponse.jsonUnsafe(data, { headers })
      }),
    })
  }),
)

const MediaHandlers = HttpApiBuilder.group(
  RentApi,
  "media",
  Effect.fn(function* (handlers) {
    const media = yield* Media
    return handlers.handleAll({
      open: ({ params }) =>
        Effect.map(media.open(params.id), ({ bytes, type }) =>
          HttpServerResponse.uint8Array(bytes, { contentType: type, headers: { "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } }),
        ),
    })
  }),
)

const PricingHandlers = HttpApiBuilder.group(
  RentApi,
  "pricing",
  Effect.fn(function* (handlers) {
    const pricing = yield* Pricing
    const ordering = yield* Ordering
    const gateway = yield* PaymentGateway
    return handlers.handleAll({
      quote: Effect.fn(function* ({ payload }) {
        const { quote } = yield* pricing.price(payload)
        return { quote, available: yield* ordering.available(payload) }
      }),
      methods: () => Effect.succeed(gateway.methods),
    })
  }),
)

const OrdersHandlers = HttpApiBuilder.group(
  RentApi,
  "orders",
  Effect.fn(function* (handlers) {
    const accounts = yield* Accounts
    const ordering = yield* Ordering
    const fulfillment = yield* Fulfillment
    const rental = yield* Rental
    const billing = yield* Billing
    const support = yield* Support
    const rateLimit = yield* OrderRateLimit
    const who = Effect.flatMap(token, accounts.whoIs)
    const isCreator = (code: string) => Effect.map(orderProofRaw, (raw) => verifiedOrders(raw).includes(code))
    const show = Effect.fnUntraced(function* (order: Order) {
      const [contact, creator] = yield* Effect.all([who, isCreator(order.code)])
      return seenBy(order, contact, creator)
    })
    const requireOwner = Effect.fnUntraced(function* (code: string) {
      const order = yield* ordering.find(code)
      const [contact, creator] = yield* Effect.all([who, isCreator(code)])
      if (!creator && !matches(order, contact)) return yield* new NotSignedIn()
      return order
    })
    const threadFor = Effect.fnUntraced(function* (order: Order) {
      const { state, notes } = yield* support.thread(order.code)
      return { state, notes: matches(order, yield* who) ? notes : null }
    })
    return handlers.handleAll({
      create: Effect.fn(function* ({ payload }) {
        const before = yield* ordering.known(payload.idempotencyKey)
        if (!before) yield* rateLimit.take(yield* clientIp)
        const created = yield* ordering.create(payload)
        yield* keepOrder(yield* orderProofRaw, created.code)
        return created
      }),
      get: ({ params }) => Effect.flatMap(ordering.find(params.code), show),
      confirmPayment: Effect.fn(function* ({ params }) {
        yield* ordering.settle(params.code)
        return yield* show(yield* fulfillment.issue(params.code, "sistem"))
      }),
      submitReturn: Effect.fn(function* ({ params, payload }) {
        yield* requireOwner(params.code)
        return yield* show(yield* rental.submitReturn(params.code, payload.receipt))
      }),
      cancel: Effect.fn(function* ({ params }) {
        yield* requireOwner(params.code)
        return yield* show(yield* ordering.cancel(params.code, "pelanggan"))
      }),
      setRefundAccount: Effect.fn(function* ({ params, payload }) {
        yield* requireOwner(params.code)
        return yield* show(yield* ordering.setRefundAccount(params.code, payload, true))
      }),
      support: ({ params }) => Effect.flatMap(ordering.find(params.code), threadFor),
      reportProblem: Effect.fn(function* ({ params, payload }) {
        const order = yield* ordering.find(params.code)
        yield* support.report(order.code, payload)
        return yield* threadFor(order)
      }),
      invoice: Effect.fn(function* ({ params }) {
        const order = yield* ordering.find(params.code)
        const invoice = yield* billing.find(params.code)
        if (!invoice) return yield* new InvoiceNotFound({ code: params.code })
        return { ...invoice, customer: { ...invoice.customer, email: seenBy(order, yield* who).customer.email } }
      }),
    })
  }),
)

const AccountHandlers = HttpApiBuilder.group(
  RentApi,
  "account",
  Effect.fn(function* (handlers) {
    const accounts = yield* Accounts
    const ordering = yield* Ordering
    const desk = yield* StaffDesk
    const profile = Effect.fnUntraced(function* ({ value, channel }: Contact) {
      const [saved, [latest]] = yield* Effect.all([accounts.profileOf({ value, channel }), ordering.of(value)])
      return { contact: value, channel, customer: saved ?? latest?.customer ?? null }
    })
    return handlers.handleAll({
      me: Effect.fn(function* () {
        const contact = yield* accounts.whoIs(yield* token)
        return contact ? yield* profile(contact) : null
      }),
      orders: Effect.fn(function* () {
        const contact = yield* accounts.whoIs(yield* token)
        if (!contact) return yield* new NotSignedIn()
        const orders = yield* ordering.of(contact.value)
        return orders.map(summaryOf)
      }),
      requestCode: Effect.fn(function* ({ payload }) {
        const { value, channel } = yield* accounts.requestCode(payload.contact, payload.language)
        return { contact: value, channel }
      }),
      signIn: Effect.fn(function* ({ payload }) {
        const { token: fresh, contact } = yield* accounts.signIn(payload.contact, payload.code)
        yield* keepSession(fresh, Duration.days(accountRules.sessionDays))
        const staff = yield* desk.find(contact.value)
        if (staff) yield* desk.log(staff, "sign_in", staff.contact)
        return yield* profile(contact)
      }),
      saveProfile: Effect.fn(function* ({ payload }) {
        const contact = yield* accounts.whoIs(yield* token)
        if (!contact) return yield* new NotSignedIn()
        yield* accounts.saveProfile(contact, payload)
        return yield* profile(contact)
      }),
      signOut: Effect.fn(function* () {
        yield* accounts.signOut(yield* token)
        yield* keepSession("", Duration.zero)
      }),
    })
  }),
)

const SandboxHandlers = HttpApiBuilder.group(
  RentApi,
  "sandbox",
  Effect.fn(function* (handlers) {
    const ordering = yield* Ordering
    const fulfillment = yield* Fulfillment
    const rental = yield* Rental
    const ledger = yield* Ledger
    const payments = yield* SandboxPayments
    const inbox = yield* SandboxInbox
    const accounts = yield* Accounts
    const by = "simulasi"
    const show = Effect.fnUntraced(function* (order: Order) {
      const [contact, raw] = yield* Effect.all([Effect.flatMap(token, accounts.whoIs), orderProofRaw])
      return seenBy(order, contact, verifiedOrders(raw).includes(order.code))
    })
    const open = (code: string) => (config.sandbox ? ordering.find(code) : Effect.fail(new OrderNotFound({ code })))
    return handlers.handleAll({
      state: () => Effect.succeed({ open: config.sandbox }),
      pay: Effect.fn(function* ({ params }) {
        yield* open(params.code)
        for (const { transactionId } of yield* ledger.unpaid(params.code)) if (transactionId) yield* payments.settle(transactionId)
        yield* Effect.orDie(ordering.settle(params.code, "now"))
        return yield* show(yield* fulfillment.issue(params.code, by))
      }),
      advance: Effect.fn(function* ({ params: { code } }) {
        const order = yield* open(code)
        const path = happyPath(order.plan.kind, order.delivery.method)
        const to = path[path.indexOf(order.status) + 1]
        const refuse = new InvalidTransition({ from: order.status, to: to ?? "closed" })
        if (!path.includes(order.status)) return yield* refuse
        switch (to) {
          case "preparing":
            return yield* fulfillment.prepare(code, by)
          case "shipped":
            return yield* fulfillment.ship(code, "JNE-CONTOH", by).pipe(Effect.catchTag("UnitNotHome", () => Effect.fail(refuse)))
          case "ready_for_pickup":
            return yield* fulfillment.ready(code, by).pipe(Effect.catchTag("UnitNotHome", () => Effect.fail(refuse)))
          case "with_customer":
            return yield* fulfillment.handover(code, by)
          case "active":
          case "return_due":
            return yield* rental.jump(code, to, by)
          case "return_in_transit":
            return yield* rental.submitReturn(code, "RESI-CONTOH")
          case "received":
            return yield* rental.receive(code, by)
          case "closed":
            return yield* order.plan.kind === "wifi" ? rental.inspect(code, 0, "Lengkap dan baik", by) : fulfillment.handover(code, by)
          default:
            return yield* refuse
        }
      }, Effect.flatMap(show)),
      inbox: ({ payload }) => (config.sandbox ? Effect.map(inbox.read(payload.contact), (code) => ({ code })) : Effect.succeed({ code: null })),
    })
  }),
)

const WebhooksHandlers = HttpApiBuilder.group(
  RentApi,
  "webhooks",
  Effect.fn(function* (handlers) {
    const ordering = yield* Ordering
    const sql = yield* Database
    return handlers.handleAll({
      sumopod: Effect.fn(function* ({ headers, payload }) {
        const nowSec = Math.floor((yield* Clock.currentTimeMillis) / 1000)
        if (!sumopodSigned(config.sumopod.webhookSecret, headers, payload, nowSec)) {
          yield* Effect.logWarning("Pemberitahuan SumoPod ditolak: tanda tangannya tidak cocok. Kalau ini berulang, periksa SUMOPOD_WEBHOOK_SECRET.")
          return yield* new NotSigned()
        }
        const body: unknown = yield* Effect.try({ try: () => JSON.parse(payload), catch: () => null }).pipe(Effect.orElseSucceed(() => null))
        const transactionId = sumopodPaymentId(body)
        yield* Effect.orDie(sql`insert into webhook_calls ${sql.insert({ source: sumopodSource, transactionId, body: sql.json(body ?? {}), receivedAt: new Date(yield* Clock.currentTimeMillis) })}`)
        if (transactionId) yield* Effect.ignore(ordering.settleTransaction(transactionId))
        return { received: true }
      }),
    })
  }),
)

const InternalHandlers = HttpApiBuilder.group(
  RentApi,
  "internal",
  Effect.fn(function* (handlers) {
    const messages = yield* Notifications
    const desk = yield* StaffDesk
    const finance = yield* Finance
    const allowed = (headers: { readonly "x-reroute-key": string }) => (sameKey(headers["x-reroute-key"], config.n8n.key) ? Effect.void : Effect.fail(new NotStaff()))
    return handlers.handleAll({
      message: ({ params, headers }) => Effect.andThen(allowed(headers), messages.open(params.id)),
      messageSent: ({ params, headers }) => Effect.andThen(allowed(headers), messages.sent(params.id)),
      messageFailed: ({ params, headers }) => Effect.andThen(allowed(headers), messages.failed(params.id)),
      report: ({ headers }) => Effect.andThen(allowed(headers), desk.report),
      financeEntries: ({ query, headers }) => Effect.andThen(allowed(headers), finance.entries(query)),
    })
  }),
)

const StaffHandlers = HttpApiBuilder.group(
  RentApi,
  "staff",
  Effect.fn(function* (handlers) {
    const accounts = yield* Accounts
    const desk = yield* StaffDesk
    const ordering = yield* Ordering
    const store = yield* OrderStore
    const media = yield* Media
    const inventory = yield* Inventory
    const ledger = yield* Ledger
    const finance = yield* Finance
    const operations = yield* Operations
    const messages = yield* Notifications
    const catalog = yield* CatalogStore
    const watch = yield* Watch
    const support = yield* Support
    const me = Effect.gen(function* () {
      const contact = yield* accounts.whoIs(yield* token)
      return contact ? yield* desk.find(contact.value) : null
    })
    const as = Effect.fnUntraced(function* (...roles: ReadonlyArray<StaffRole>) {
      const staff = yield* me
      if (!staff || (staff.role !== "admin" && roles.length > 0 && !roles.includes(staff.role))) return yield* new NotStaff()
      return staff
    })
    return handlers.handleAll({
      me: () => me,
      orders: Effect.fn(function* ({ query }) {
        yield* as()
        const orders = yield* store.list({ status: query.status, search: query.search })
        return orders.map((order) => ({ ...summaryOf(order), customer: order.customer.name, createdAt: order.createdAt }))
      }),
      order: ({ params }) => Effect.andThen(as(), ordering.find(params.code)),
      act: Effect.fn(function* ({ params, payload }) {
        return yield* desk.act(yield* as("operations"), params.code, payload)
      }),
      refunds: () => Effect.andThen(as("finance", "operations"), ledger.waiting),
      refundSent: Effect.fn(function* ({ params, payload }) {
        return yield* desk.refundSent(yield* as("finance"), params.id, payload.proof)
      }),
      units: () => Effect.andThen(as(), inventory.units),
      addUnit: Effect.fn(function* ({ payload }) {
        const staff = yield* as("operations")
        const unit = yield* inventory.add(payload.id, payload.tier)
        yield* desk.log(staff, "add_unit", unit.id)
        return unit
      }),
      setUnit: Effect.fn(function* ({ params, payload }) {
        const staff = yield* as("operations")
        if (payload.state === "out") return yield* new UnitNotHome()
        const unit = yield* inventory.setState(params.id, payload.state)
        yield* desk.log(staff, "set_unit", unit.id, payload)
        return unit
      }),
      report: () => Effect.andThen(as(), desk.report),
      operations: () => Effect.andThen(as("operations"), operations.summary),
      support: () => Effect.andThen(as("operations"), support.board),
      answerSupport: Effect.fn(function* ({ params, payload }) {
        const staff = yield* as("operations")
        yield* support.answer(staff, params.code, payload)
        yield* desk.log(staff, "answer_support", params.code, { text: payload.text })
        return yield* support.board
      }),
      closeSupport: Effect.fn(function* ({ params, payload }) {
        const staff = yield* as("operations")
        yield* support.close(params.code, payload.after)
        yield* desk.log(staff, "close_support", params.code)
        return yield* support.board
      }),
      finance: ({ query }) => Effect.andThen(as("finance"), finance.summary(query.range)),
      invoices: ({ query }) => Effect.andThen(as("finance"), finance.invoices(query.range)),
      catalog: () => Effect.andThen(as(), catalog.entries),
      saveCatalog: Effect.fn(function* ({ payload: { entry, isNew } }) {
        const staff = yield* as("content")
        const { version } = yield* catalog.save(staff.contact, entry, isNew)
        yield* desk.log(staff, isNew ? "add_catalog" : "save_catalog", `${entry.item.kind}/${catalogId(entry.item)}`, entry)
        return { version }
      }),
      media: () => Effect.andThen(as("content"), media.list),
      addMedia: Effect.fn(function* ({ payload }) {
        const staff = yield* as("content")
        const file = yield* media.save(staff.contact, payload)
        yield* desk.log(staff, "add_media", file.id, { size: file.size })
        return file
      }),
      troubles: () => Effect.andThen(as("admin"), watch.troubles),
      team: () => Effect.andThen(as("admin"), desk.team),
      saveMember: Effect.fn(function* ({ payload }) {
        return yield* desk.saveMember(yield* as("admin"), payload)
      }),
      removeMember: Effect.fn(function* ({ payload }) {
        yield* desk.removeMember(yield* as("admin"), payload.contact)
      }),
      audit: ({ query }) => Effect.andThen(as("admin"), desk.audit(query.range)),
      messages: () => Effect.andThen(as("admin"), messages.board),
      resendMessage: Effect.fn(function* ({ params }) {
        yield* desk.resend(yield* as("admin"), params.id)
      }),
    })
  }),
)

export const HandlersLayer = Layer.mergeAll(CatalogHandlers, MediaHandlers, PricingHandlers, OrdersHandlers, AccountHandlers, SandboxHandlers, WebhooksHandlers, InternalHandlers, StaffHandlers)

const CountFailures = HttpRouter.middleware(
  Effect.map(Watch, (watch) => (app) =>
    Effect.onExit(app, (exit) =>
      Effect.gen(function* () {
        const { status } = Exit.isSuccess(exit) ? exit.value : (yield* HttpServerError.causeResponse(exit.cause))[0]
        if (status < 500) return
        const { method, url } = yield* HttpServerRequest.HttpServerRequest
        yield* watch.failed(status, method, url)
      }),
    ),
  ),
  { global: true },
)

export const QuietRoutes = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const catalog = yield* CatalogStore
    const version = catalog.current.pipe(Effect.withTracerEnabled(false), Effect.flatMap(({ version }) => HttpServerResponse.json({ version })))
    yield* router.add("GET", healthPath, HttpServerResponse.json({ ok: true }).pipe(HttpMiddleware.withLoggerDisabled))
    yield* router.add("GET", versionPath, version.pipe(HttpMiddleware.withLoggerDisabled))
  }),
)

export const ApiRoutes = HttpApiBuilder.layer(RentApi, { openapiPath: "/openapi.json" }).pipe(Layer.provide(HandlersLayer), Layer.provideMerge(CountFailures))
