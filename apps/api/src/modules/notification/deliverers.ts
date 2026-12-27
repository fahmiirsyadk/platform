import { createHmac } from "node:crypto"
import type { OutgoingMessage } from "@rent/api-contract"
import type { ContactChannel } from "@rent/domain"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import type { Composed } from "./content.ts"
import { Deliverer, DeliveryFailed, DirectMail } from "./index.ts"

const timeout = "10 seconds"

const reasonOf = (error: unknown): string =>
  typeof error === "object" && error !== null && "_tag" in error && typeof error._tag === "string" ? error._tag : "gagal"

const mailpit = (url: string, from: string) =>
  Effect.map(HttpClient.HttpClient, (plain) => {
    const client = HttpClient.filterStatusOk(plain)
    const send = HttpClientRequest.post(`${url.replace(/\/+$/, "")}/api/v1/send`)
    return (channel: ContactChannel, { to, subject, text, html }: Composed) => {
      const body = {
        From: { Email: from, Name: "Reroute" },
        To: [{ Email: channel === "whatsapp" ? `${to}@whatsapp.local` : to }],
        Subject: subject,
        Text: text,
        HTML: html,
      }
      return client.execute(HttpClientRequest.bodyJsonUnsafe(send, body)).pipe(
        Effect.asVoid,
        Effect.timeout(timeout),
        Effect.mapError((error) => new DeliveryFailed({ reason: reasonOf(error) })),
      )
    }
  })

export const mailpitDeliverer = (url: string, from: string): Layer.Layer<Deliverer, never, HttpClient.HttpClient> =>
  Layer.effect(
    Deliverer,
    Effect.map(mailpit(url, from), (send) => Deliverer.of({ deliver: (message: OutgoingMessage) => Effect.as(send(message.channel, message), "sent" as const) })),
  )

export const mailpitDirect = (url: string, from: string): Layer.Layer<DirectMail, never, HttpClient.HttpClient> =>
  Layer.effect(DirectMail, Effect.map(mailpit(url, from), (send) => DirectMail.of({ send })))

export const resendDirect = (options: { readonly key: string; readonly url: string; readonly from: string }): Layer.Layer<DirectMail, never, HttpClient.HttpClient> =>
  Layer.effect(
    DirectMail,
    Effect.map(HttpClient.HttpClient, (plain) => {
      const client = HttpClient.filterStatusOk(plain)
      const emails = HttpClientRequest.post(`${options.url.replace(/\/+$/, "")}/emails`, { headers: { authorization: `Bearer ${options.key}` } })
      return DirectMail.of({
        send: (channel, { to, subject, text, html }) =>
          channel === "whatsapp"
            ? Effect.fail(new DeliveryFailed({ reason: "WhatsApp belum tersambung" }))
            : client.execute(HttpClientRequest.bodyJsonUnsafe(emails, { from: `Reroute <${options.from}>`, to: [to], subject, text, html })).pipe(
                Effect.asVoid,
                Effect.timeout(timeout),
                Effect.mapError((error) => new DeliveryFailed({ reason: reasonOf(error) })),
              ),
      })
    }),
  )

export const n8nDeliverer = (options: { readonly url: string; readonly key: string }): Layer.Layer<Deliverer, never, HttpClient.HttpClient> =>
  Layer.effect(
    Deliverer,
    Effect.gen(function* () {
      const client = HttpClient.filterStatusOk(yield* HttpClient.HttpClient)
      return Deliverer.of({
        deliver: (message: OutgoingMessage) => {
          const body = JSON.stringify({ id: message.id, template: message.template, channel: message.channel })
          const signature = createHmac("sha256", options.key).update(body).digest("hex")
          const request = HttpClientRequest.post(options.url, { headers: { "x-reroute-signature": signature } }).pipe(
            HttpClientRequest.bodyText(body, "application/json"),
          )
          return client.execute(request).pipe(
            Effect.asVoid,
            Effect.as("accepted" as const),
            Effect.timeout(timeout),
            Effect.mapError((error) => new DeliveryFailed({ reason: reasonOf(error) })),
          )
        },
      })
    }),
  )
