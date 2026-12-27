import type { StaffRole } from "@rent/domain"
import { createHash } from "node:crypto"
import { Effect } from "effect"
import { HttpClientRequest, HttpRouter, HttpServerError, HttpServerRequest } from "effect/http"
import { Database } from "../src/db/index.ts"
import { ApiRoutes } from "../src/http.ts"
import { NOW } from "./sample.ts"

export const seat = Effect.fnUntraced(function* (role: StaffRole) {
  const sql = yield* Database
  const contact = `${role}@reroute.test`
  const token = `token-${role}`
  yield* sql`insert into staff (contact, name, role) values (${contact}, ${role}, ${role}) on conflict (contact) do nothing`
  yield* sql`insert into sessions (token_hash, contact, channel, expires_at)
    values (${createHash("sha256").update(token).digest("hex")}, ${contact}, 'email', ${new Date(NOW + 24 * 60 * 60 * 1000)}) on conflict (token_hash) do nothing`
  return token
}, Effect.orDie)

type Send = [method: "GET" | "POST" | "DELETE", path: string, token: string | null, payload?: unknown]

export const sender = Effect.map(HttpRouter.toHttpEffect(ApiRoutes), (app) => Effect.fnUntraced(function* (...[method, path, token, payload]: Send) {
  let request = HttpClientRequest.make(method)(`http://localhost:3000/api${path}`)
  if (token) request = HttpClientRequest.setHeader(request, "cookie", `reroute_sesi=${token}`)
  if (payload instanceof Uint8Array) request = HttpClientRequest.bodyUint8Array(request, payload)
  else if (payload !== undefined) request = HttpClientRequest.bodyJsonUnsafe(request, payload)
  const response = yield* app.pipe(
    Effect.provideService(HttpServerRequest.HttpServerRequest, HttpServerRequest.fromClientRequest(request)),
    Effect.catchCause((cause) => Effect.map(HttpServerError.causeResponse(cause), ([answer]) => answer)),
  )
  const text = response.body._tag === "Uint8Array" ? new TextDecoder().decode(response.body.body) : ""
  const body: unknown = text === "" ? null : JSON.parse(text)
  return { status: response.status, body }
}))

export const send = (...request: Send) => Effect.flatMap(sender, (one) => one(...request))
