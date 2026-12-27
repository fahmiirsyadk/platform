import { createHmac, timingSafeEqual } from "node:crypto"
import { GatewayUnavailable, type PaymentMethod } from "@rent/domain"
import { Clock, Data, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http"
import { Database } from "../../db/index.ts"
import { type NewPayment, PaymentGateway } from "./gateway.ts"

export const sumopodSource = "sumopod"

const codes: Partial<Record<PaymentMethod, string>> = { qris: "QRIS" }

const HOUR = 3_600_000

const Created = Schema.Struct({
  payment_id: Schema.NonEmptyString,
  payment_link_url: Schema.NonEmptyString,
  payment_code: Schema.optionalKey(Schema.NullOr(Schema.String)),
  payment_code_type: Schema.optionalKey(Schema.NullOr(Schema.String)),
})

const shown: ReadonlyArray<string | null | undefined> = ["QR_TEXT", "ACCOUNT_NUMBER"]

class Refused extends Data.TaggedError("SumopodRefused")<{ readonly reason: string }> {}

const Notice = Schema.Struct({ data: Schema.Struct({ payment_id: Schema.NonEmptyString }) })

interface SumopodOptions {
  readonly key: string
  readonly url: string
  readonly publicUrl: string
}

export const SumopodGatewayLayer = (options: SumopodOptions): Layer.Layer<PaymentGateway, never, Database> =>
  Layer.effect(
    PaymentGateway,
    Effect.gen(function* () {
      const http = yield* HttpClient.HttpClient
      const sql = yield* Database
      const base = options.url.replace(/\/+$/, "")
      const shop = options.publicUrl.replace(/\/+$/, "")

      const open = Effect.fnUntraced(function* (request: HttpClientRequest.HttpClientRequest) {
        const response = yield* http.execute(request)
        if (response.status >= 300) return yield* new Refused({ reason: `status ${response.status} ${(yield* response.text).slice(0, 200)}` })
        const made = yield* Schema.decodeUnknownEffect(Created)(yield* response.json)
        return { transactionId: made.payment_id, link: made.payment_link_url, code: shown.includes(made.payment_code_type) ? made.payment_code || null : null }
      })

      return PaymentGateway.of({
        methods: Object.keys(codes) as ReadonlyArray<PaymentMethod>,

        create: Effect.fn("Sumopod.create")(function* (input: NewPayment) {
          const left = input.expiresAt - (yield* Clock.currentTimeMillis)
          const back = `${shop}${input.language === "en" ? "/en" : ""}/pesanan/${encodeURIComponent(input.orderCode)}`
          const returns = shop.startsWith("https://") ? { success_return_url: back, cancel_return_url: back } : {}
          const request = HttpClientRequest.post(`${base}/api/v1/payments`, { acceptJson: true, headers: { "x-api-key": options.key } }).pipe(
            HttpClientRequest.bodyJsonUnsafe({
              order_id: `${input.orderCode}-${crypto.randomUUID().slice(0, 6)}`,
              amount: input.amount,
              currency: "IDR",
              expires_in_hours: Math.min(24, Math.max(1, Math.ceil(left / HOUR))),
              ...returns,
              ...(codes[input.method] ? { payment_method_type_code: codes[input.method] } : {}),
            }),
          )
          return yield* open(request).pipe(
            Effect.timeout("10 seconds"),
            Effect.catch((error) =>
              Effect.logWarning(`SumoPod create gagal: ${error instanceof Refused ? error.reason : "jaringan, waktu habis, atau jawaban tidak dikenal"}`).pipe(
                Effect.andThen(Effect.fail(new GatewayUnavailable())),
              ),
            ),
          )
        }),

        status: Effect.fn("Sumopod.status")(function* (transactionId: string) {
          const [row] = yield* Effect.orDie(sql<{ readonly method: string | null }>`
            select w.body->'data'->>'payment_method' as method
            from webhook_calls w join payments p on p.transaction_id = w.transaction_id
            where w.source = ${sumopodSource} and w.transaction_id = ${transactionId}
              and w.body->>'event_type' = 'payment.completed' and (w.body->'data'->>'amount')::numeric >= p.amount
            order by w.id limit 1`)
          return { paid: row !== undefined, method: row?.method ?? null }
        }),
      })
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer))

export interface SvixHeaders {
  readonly "svix-id": string
  readonly "svix-timestamp": string
  readonly "svix-signature": string
}

export const sumopodSigned = (secret: string, headers: SvixHeaders, raw: string, nowSec?: number): boolean => {
  if (secret === "") return false
  if (nowSec !== undefined) {
    if (!/^\d+$/.test(headers["svix-timestamp"])) return false
    if (Math.abs(nowSec - Number(headers["svix-timestamp"])) > 300) return false
  }
  const expected = createHmac("sha256", Buffer.from(secret.replace(/^whsec_/, ""), "base64"))
    .update(`${headers["svix-id"]}.${headers["svix-timestamp"]}.${raw}`)
    .digest()
  return headers["svix-signature"].split(" ").some((entry) => {
    const [version, value = ""] = entry.split(",")
    const given = Buffer.from(value, "base64")
    return version === "v1" && given.length === expected.length && timingSafeEqual(given, expected)
  })
}

export const sumopodPaymentId = (body: unknown): string | null =>
  Option.getOrNull(Option.map(Schema.decodeUnknownOption(Notice)(body), (notice) => notice.data.payment_id))
