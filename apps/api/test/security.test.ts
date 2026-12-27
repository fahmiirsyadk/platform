import { assert, layer } from "@effect/vitest"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { StaffDesk } from "../src/modules/staff/index.ts"
import { sumopodSigned } from "../src/modules/payment/index.ts"
import { OrderRateLimit } from "../src/rate-limit.ts"
import { NOW } from "./sample.ts"
import { account, guestClient, makeClient, order, simOrder, staff, testServer } from "./server.ts"
import { seat, send } from "./staff.ts"

layer(testServer)("keamanan dan validasi pesanan", (it) => {
  it.effect("tamu tanpa bukti kepemilikan tidak melihat QR eSIM, tidak bisa membatalkan, mengisi resi, atau menyuntik rekening", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const creator = yield* makeClient
      const stranger = yield* guestClient
      const esim = yield* creator.orders.create({
        payload: { ...order("esim-privasi"), selection: { destination: "japan", planId: "esim-japan-go-daily-1gb-1d", quantity: 1 }, delivery: { method: "email" }, refund: undefined, expectedTotal: 19_000 },
      })
      yield* creator.sandbox.pay({ params: { code: esim.code } })

      const seenByCreator = yield* creator.orders.get({ params: { code: esim.code } })
      assert.deepStrictEqual(seenByCreator.esims, [`QR ${esim.code}-1`])
      const seenByStranger = yield* stranger.orders.get({ params: { code: esim.code } })
      assert.deepStrictEqual(seenByStranger.esims, [])

      const ownerBrowser = yield* makeClient
      yield* ownerBrowser.account.requestCode({ payload: { contact: "rani@example.com" } })
      const { code: otp } = yield* ownerBrowser.sandbox.inbox({ payload: { contact: "rani@example.com" } })
      yield* ownerBrowser.account.signIn({ payload: { contact: "rani@example.com", code: otp ?? "" } })
      const seenBySignedOwner = yield* ownerBrowser.orders.get({ params: { code: esim.code } })
      assert.deepStrictEqual(seenBySignedOwner.esims, [`QR ${esim.code}-1`])

      const wifi = yield* creator.orders.create({ payload: order("wifi-privasi") })
      yield* creator.sandbox.pay({ params: { code: wifi.code } })
      for (let i = 0; i < 5; i++) yield* creator.sandbox.advance({ params: { code: wifi.code } })
      assert.strictEqual((yield* stranger.orders.submitReturn({ params: { code: wifi.code }, payload: { receipt: "RESI123" } }).pipe(Effect.flip))._tag, "NotSignedIn")
      assert.strictEqual((yield* ownerBrowser.orders.submitReturn({ params: { code: wifi.code }, payload: { receipt: "RESI123" } })).status, "return_in_transit")

      const sim = yield* creator.orders.create({ payload: simOrder("sim-privasi") })
      yield* creator.sandbox.pay({ params: { code: sim.code } })
      assert.strictEqual((yield* stranger.orders.cancel({ params: { code: sim.code } }).pipe(Effect.flip))._tag, "NotSignedIn")
      yield* ownerBrowser.orders.cancel({ params: { code: sim.code } })
      assert.strictEqual((yield* stranger.orders.setRefundAccount({ params: { code: sim.code }, payload: account }).pipe(Effect.flip))._tag, "NotSignedIn")
      assert.strictEqual((yield* ownerBrowser.orders.setRefundAccount({ params: { code: sim.code }, payload: account })).refunds[0]?.state, "ready")
    }))

  it.effect("kunci idempoten yang dipakai ulang dengan isi berbeda ditolak tanpa membocorkan data pesanan lama", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const creator = yield* makeClient
      const stranger = yield* guestClient
      const original = yield* creator.orders.create({ payload: order("kunci-unik") })
      const replaySame = yield* creator.orders.create({ payload: order("kunci-unik") })
      assert.strictEqual(replaySame.code, original.code)

      const conflict = yield* stranger.orders
        .create({ payload: { ...order("kunci-unik"), customer: { name: "Orang Lain", email: "lain@example.com", whatsapp: "081900000000" } } })
        .pipe(Effect.flip)
      assert.strictEqual(conflict._tag, "OrderConflict")
    }))

  it.effect("aksi pengiriman staf wajib cocok dengan cara terima, dan isian kosong atau negatif ditolak", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const desk = yield* StaffDesk
      const ops = yield* seat("operations")
      const booth = yield* client.orders.create({ payload: order("cocok-booth") })
      yield* client.sandbox.pay({ params: { code: booth.code } })
      yield* desk.act(staff, booth.code, { action: "prepare" })

      assert.strictEqual((yield* desk.act(staff, booth.code, { action: "ship", receipt: "JNE123" }).pipe(Effect.flip))._tag, "InvalidTransition")
      assert.strictEqual((yield* send("POST", `/staff/orders/${booth.code}/act`, ops, { action: "ship", receipt: "   " })).status, 400)
      assert.strictEqual((yield* send("POST", `/staff/orders/${booth.code}/act`, ops, { action: "inspect", charge: -1, note: "" })).status, 400)
      assert.strictEqual((yield* send("POST", "/staff/units", ops, { id: "   ", tier: "savvy" })).status, 400)
      assert.strictEqual((yield* send("POST", `/orders/${booth.code}/return-proof`, null, { receipt: "" })).status, 400)

      const address = { kind: "rumah", name: "Rani", phone: "081234567890", province: "DKI Jakarta", city: "Jakarta Selatan", district: "Setiabudi", village: "Kuningan Timur", postal: "12950", street: "Jl. Contoh No. 7", note: "" } as const
      const courier = yield* client.orders.create({ payload: { ...order("cocok-kurir"), delivery: { method: "courier", address } } })
      yield* client.sandbox.pay({ params: { code: courier.code } })
      yield* desk.act(staff, courier.code, { action: "prepare" })
      assert.strictEqual((yield* desk.act(staff, courier.code, { action: "ready" }).pipe(Effect.flip))._tag, "InvalidTransition")
      assert.strictEqual((yield* desk.act(staff, courier.code, { action: "ship", receipt: "JNE123" })).status, "shipped")
    }))

  it.effect("pembatas pembuatan pesanan menolak lonjakan dari satu alamat dan pulih setelah jendela waktu lewat", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const limiter = yield* OrderRateLimit
      yield* limiter.take("1.2.3.4")
      yield* limiter.take("1.2.3.4")
      const blocked = yield* limiter.take("1.2.3.4").pipe(Effect.flip)
      assert.strictEqual(blocked._tag, "OrderRateLimited")
      yield* limiter.take("5.6.7.8")
      yield* TestClock.adjust("61 seconds")
      yield* limiter.take("1.2.3.4")
    }).pipe(Effect.provide(OrderRateLimit.layer({ limit: 2, windowMs: 60_000 }))))

  it("tanda tangan webhook yang usang ditolak bila waktu sekarang diperiksa", () => {
    const sample = { "svix-id": "msg_loFOjxBNrRLzqYUf", "svix-timestamp": "1731705121", "svix-signature": "v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=" }
    const raw = '{"event_type":"ping","data":{"success":true}}'
    const known = "whsec_plJ3nmyCDGBKInavdOK15jsl"
    assert.isTrue(sumopodSigned(known, sample, raw, 1731705121))
    assert.isFalse(sumopodSigned(known, sample, raw, 1731705121 + 301))
  })
})
