import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { sandboxOpen } from "../src/config.ts"
import { ClosedGatewayLayer, PaymentGateway } from "../src/modules/payment/index.ts"

describe("mode demo", () => {
  it("menyala hanya selama alamat platformnya di komputer ini", () => {
    for (const PUBLIC_URL of [undefined, "", "http://localhost:3000", "http://127.0.0.1:3200/", "http://reroute.test", "https://platform.localhost"]) assert.isTrue(sandboxOpen({ PUBLIC_URL }), String(PUBLIC_URL))
    for (const PUBLIC_URL of ["https://reroute.id", "http://203.0.113.7:3000", "https://localhost.reroute.id", "https://demo.reroute.id/localhost", "https://reroute.id?asal=http://localhost:3000"]) assert.isFalse(sandboxOpen({ PUBLIC_URL }), PUBLIC_URL)
  })

  it("SANDBOX yang diisi selalu menang", () => {
    assert.isTrue(sandboxOpen({ SANDBOX: "true", PUBLIC_URL: "https://uji.reroute.id" }))
    assert.isFalse(sandboxOpen({ SANDBOX: "false", PUBLIC_URL: "http://localhost:3000" }))
    assert.isFalse(sandboxOpen({ SANDBOX: "ya", PUBLIC_URL: "http://localhost:3000" }))
    assert.isFalse(sandboxOpen({ SANDBOX: "", PUBLIC_URL: "https://reroute.id" }))
  })

  it.effect("tanpa simulasi dan tanpa kunci SumoPod, tidak ada cara bayar yang ditawarkan", () =>
    Effect.gen(function* () {
      const gateway = yield* PaymentGateway
      assert.deepStrictEqual(gateway.methods, [])
      const refused = yield* gateway.create({ id: "x", orderCode: "RR-TIDAKADA00", amount: 1, method: "qris", description: "", expiresAt: 0, language: "id" }).pipe(Effect.flip)
      assert.strictEqual(refused._tag, "GatewayUnavailable")
    }).pipe(Effect.provide(ClosedGatewayLayer)))
})
