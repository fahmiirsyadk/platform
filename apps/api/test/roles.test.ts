import { assert, layer } from "@effect/vitest"
import type { StaffRole } from "@rent/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { NOW } from "./sample.ts"
import { testServer } from "./server.ts"
import { seat, sender } from "./staff.ts"

const roles: ReadonlyArray<StaffRole> = ["admin", "operations", "finance", "content"]
const everyone = roles
const id = "00000000-0000-4000-8000-000000000000"

const doors: ReadonlyArray<readonly [method: "GET" | "POST" | "DELETE", path: string, allowed: ReadonlyArray<StaffRole>, payload?: unknown]> = [
  ["GET", "/staff/orders", everyone],
  ["GET", "/staff/orders/RR-TIDAKADA00", everyone],
  ["POST", "/staff/orders/RR-TIDAKADA00/act", ["admin", "operations"], { action: "prepare" }],
  ["GET", "/staff/refunds", ["admin", "operations", "finance"]],
  ["POST", `/staff/refunds/${id}/sent`, ["admin", "finance"], { proof: "x" }],
  ["GET", "/staff/units", everyone],
  ["POST", "/staff/units", ["admin", "operations"], { id: "S-001", tier: "savvy" }],
  ["POST", "/staff/units/S-001", ["admin", "operations"], { state: "home" }],
  ["GET", "/staff/report", everyone],
  ["GET", "/staff/operations", ["admin", "operations"]],
  ["GET", "/staff/support", ["admin", "operations"]],
  ["POST", "/staff/support/RR-TIDAKADA00/answer", ["admin", "operations"], { text: "Coba nyalakan ulang", after: id }],
  ["POST", "/staff/support/RR-TIDAKADA00/close", ["admin", "operations"], { after: id }],
  ["GET", "/staff/finance?range=7", ["admin", "finance"]],
  ["GET", "/staff/invoices?range=7", ["admin", "finance"]],
  ["GET", "/staff/catalog", everyone],
  ["GET", "/staff/media", ["admin", "content"]],
  ["POST", "/staff/media", ["admin", "content"], new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  ["POST", "/staff/catalog", ["admin", "content"], { entry: { item: { kind: "region", body: { id: "uji-peran", name: "Uji peran" } }, active: true, position: 0 }, isNew: true }],
  ["GET", "/staff/troubles", ["admin"]],
  ["GET", "/staff/team", ["admin"]],
  ["POST", "/staff/team", ["admin"], { contact: "tidak-ada@reroute.test", name: "Tidak Ada", role: "content", isNew: false }],
  ["POST", "/staff/team/remove", ["admin"], { contact: "tidak-ada@reroute.test" }],
  ["GET", "/staff/audit?range=7", ["admin"]],
  ["GET", "/staff/messages", ["admin"]],
  ["POST", `/staff/messages/${id}/resend`, ["admin"]],
]

layer(testServer)("izin tiap peran, dan tertutup tanpa sesi", (it) => {
  for (const [method, path, allowed, payload] of doors) {
    it.effect(`${method} ${path}`, () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(NOW)
        const send = yield* sender
        const seats = yield* Effect.forEach(roles, (role) => Effect.map(seat(role), (token) => ({ role, token })))
        const answers = yield* Effect.forEach([{ role: null, token: null }, ...seats], ({ role, token }) => Effect.map(send(method, path, token, payload), ({ status }) => ({ role, status })), { concurrency: "unbounded" })
        for (const { role, status } of answers) {
          assert.strictEqual(status !== 403, role !== null && allowed.includes(role), `${role ?? "yang belum masuk"}: ${status}`)
          assert.isBelow(status, 500, role ?? "yang belum masuk")
        }
      }))
  }
})
