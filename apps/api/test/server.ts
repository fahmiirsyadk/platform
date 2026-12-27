import { RentApi } from "@rent/api-contract"
import type { CreateOrder, OutgoingMessage } from "@rent/api-contract"
import { type Order, addDays, todayInJakarta } from "@rent/domain"
import { assert } from "@effect/vitest"
import { Context, Effect, Layer, Ref, type Scope } from "effect"
import { Cookies, HttpClient, HttpClientResponse, HttpEffect, HttpRouter, HttpServer, type HttpServerRequest } from "effect/http"
import { HttpApiClient, HttpApiTest } from "effect/http-api"
import { TestClock } from "effect/testing"
import { ApiRoutes, HandlersLayer } from "../src/http.ts"
import { OrderRateLimit } from "../src/rate-limit.ts"
import { EsimProvider, EsimUnavailable } from "../src/modules/fulfillment/index.ts"
import { Deliverer, DeliveryFailed, DirectMail } from "../src/modules/notification/index.ts"
import type { Database } from "../src/db/index.ts"
import { type PaymentGateway, SandboxGatewayLayer, type SandboxPayments } from "../src/modules/payment/index.ts"
import { ServicesLayer } from "../src/services.ts"
import { freshDatabase } from "./database.ts"
import { NOW } from "./sample.ts"

interface Letter {
  readonly to: string
  readonly subject: string
  readonly text: string
}

export class Outside extends Context.Service<
  Outside,
  {
    readonly mail: Ref.Ref<ReadonlyArray<OutgoingMessage>>
    readonly letters: Ref.Ref<ReadonlyArray<Letter>>
    readonly lettersDown: Ref.Ref<boolean>
    readonly esim: Ref.Ref<"ok" | "down" | "mute" | "first">
    readonly profiles: Ref.Ref<ReadonlyArray<string>>
  }
>()("@rent/api/test/Outside") {}

const OutsideLayer = Layer.effect(
  Outside,
  Effect.gen(function* () {
    return Outside.of({ mail: yield* Ref.make<ReadonlyArray<OutgoingMessage>>([]), letters: yield* Ref.make<ReadonlyArray<Letter>>([]), lettersDown: yield* Ref.make(false), esim: yield* Ref.make<"ok" | "down" | "mute" | "first">("ok"), profiles: yield* Ref.make<ReadonlyArray<string>>([]) })
  }),
)

const DelivererLayer = Layer.effect(
  Deliverer,
  Effect.map(Outside, ({ mail }) => Deliverer.of({ deliver: (message) => Effect.as(Ref.update(mail, (all) => [...all, message]), "sent" as const) })),
)

const DirectLayer = Layer.effect(
  DirectMail,
  Effect.map(Outside, ({ letters, lettersDown }) =>
    DirectMail.of({
      send: (_channel, { to, subject, text }) => Effect.flatMap(Ref.get(lettersDown), (down) => (down ? Effect.fail(new DeliveryFailed({ reason: "mati" })) : Ref.update(letters, (all) => [...all, { to, subject, text }]))),
    }),
  ),
)

const EsimLayer = Layer.effect(
  EsimProvider,
  Effect.map(Outside, ({ esim, profiles }) => {
    const answer = Effect.flatMap(Ref.get(esim), (state) => (state === "ok" || state === "first" ? Effect.void : Effect.fail(new EsimUnavailable({ reason: state }))))
    return EsimProvider.of({
      find: Effect.fnUntraced(function* (reference: string) {
        if ((yield* Ref.get(esim)) === "down") yield* answer
        return (yield* Ref.get(profiles)).includes(reference) ? `QR ${reference}` : null
      }),
      issue: Effect.fnUntraced(function* (reference: string) {
        yield* TestClock.withLive(Effect.sleep("30 millis"))
        const state = yield* Ref.get(esim)
        if (state === "first" && !reference.endsWith("-1")) return yield* new EsimUnavailable({ reason: state })
        if (state !== "down") yield* Ref.update(profiles, (all) => [...all, reference])
        yield* answer
        return `QR ${reference}`
      }),
      revoke: (reference) => Ref.update(profiles, (all) => all.filter((made) => made !== reference)),
    })
  }),
)

export const serverWith = (gateway: Layer.Layer<PaymentGateway | SandboxPayments, never, Database>) =>
  HandlersLayer.pipe(
    Layer.provideMerge(OrderRateLimit.unlimited),
    Layer.provideMerge(ServicesLayer),
    Layer.provideMerge(Layer.mergeAll(gateway, DirectLayer, DelivererLayer, EsimLayer)),
    Layer.provideMerge(OutsideLayer),
    Layer.provideMerge(freshDatabase),
    Layer.merge(HttpServer.layerServices),
  )

export const testServer = serverWith(SandboxGatewayLayer)

export const guestClient = HttpApiTest.groups(RentApi, ["catalog", "pricing", "orders", "account", "sandbox", "staff", "webhooks", "internal"])

export const makeClient = Effect.gen(function* () {
  const app = yield* HttpRouter.toHttpEffect(ApiRoutes)
  const services = yield* Effect.context<never>()
  const handle = HttpEffect.toWebHandlerWith<never, HttpServerRequest.HttpServerRequest | Scope.Scope>(services)(app)
  const jar = yield* Ref.make<ReadonlyArray<Cookies.Cookie>>([])
  const base = HttpClient.make((request, url, signal) =>
    Effect.promise(async () => {
      const init: RequestInit = { method: request.method, headers: request.headers as Record<string, string>, signal }
      if (request.body._tag === "Uint8Array") init.body = request.body.body as BodyInit
      else if (request.body._tag === "Raw") init.body = request.body.body as BodyInit
      const response = await handle(new Request(url, init))
      return HttpClientResponse.fromWeb(request, response)
    }),
  )
  const httpClient = HttpClient.withCookiesRef(base, jar)
  return yield* HttpApiClient.makeWith(RentApi, { httpClient, baseUrl: "http://localhost:3000" })
})

export const start = addDays(todayInJakarta(NOW), 10)
export const end = addDays(start, 4)

export const account = { bank: "BCA", number: "1234567890", owner: "Rani Putri" }

export const order = (key: string, quantity = 1, from = start, to = end): CreateOrder => ({
  idempotencyKey: key,
  selection: { destination: "japan", planId: "wifi-japan-savvy", quantity, start: from, end: to },
  delivery: { method: "booth", boothId: "cgk-t3", date: addDays(from, -2) },
  customer: { name: "Rani Putri", email: "rani@example.com", whatsapp: "0812 3456 7890" },
  paymentMethod: "qris",
  refund: account,
  expectedTotal: quantity * (40_000 * 5 + 500_000),
})

export const simOrder = (key: string, quantity = 1, from = start): CreateOrder => ({
  idempotencyKey: key,
  selection: { destination: "japan", planId: "sim-japan-daily-1gb-3d", quantity, start: from },
  delivery: { method: "booth", boothId: "cgk-t3", date: addDays(from, -2) },
  customer: { name: "Rani Putri", email: "rani@example.com", whatsapp: "0812 3456 7890" },
  paymentMethod: "qris",
  expectedTotal: quantity * 69_000,
})

export const staff = { contact: "staf@reroute.test", name: "Admin", role: "admin" } as const

export const moneyAccounted = (o: Order, received: number) => {
  const back = o.refunds.reduce((sum, r) => sum + r.amount, 0)
  const kept = ["awaiting_payment", "expired", "cancelled"].includes(o.status) ? 0 : o.quote.total
  const depositBack = o.refunds.filter((r) => r.cause === "deposit").reduce((sum, r) => sum + r.amount, 0)
  assert.strictEqual(received, kept + back - depositBack, `uang pesanan ${o.code}`)
}
