import { assert, it, layer } from "@effect/vitest"
import { GatewayUnavailable } from "@rent/domain"
import { Context, Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { createHmac } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { Database } from "../src/db/index.ts"
import { Ordering } from "../src/modules/ordering/index.ts"
import { Ledger, type NewPayment, PaymentGateway, SandboxPayments, SumopodGatewayLayer, sumopodPaymentId, sumopodSigned } from "../src/modules/payment/index.ts"
import { freshDatabase } from "./database.ts"
import { NOW } from "./sample.ts"
import { makeClient, moneyAccounted, order, serverWith } from "./server.ts"

const secret = "whsec_cmFoYXNpYS11amktdW50dWstdGVz"
const key = "kunci-tiruan-untuk-tes"
const HOUR = 3_600_000

interface Seen {
  readonly method: string | undefined
  readonly path: string | undefined
  readonly key: string | undefined
  readonly body: Record<string, unknown>
}
interface Reply {
  readonly status: number
  readonly body: string
}

const made = (n: number, extra: object = { payment_code: "1308300301295957", payment_code_type: "ACCOUNT_NUMBER", payment_channel_used: "BRI.VA" }): Reply => ({
  status: 201,
  body: JSON.stringify({ payment_id: `bayar-${n}`, order_id: "INV", amount: 50000, fee: 650, net_amount: 49350, currency: "IDR", payment_link_url: `https://pay.sumopod.com/pay/bayar-${n}`, ...extra, status: "pending", expires_at: "2026-12-26T21:43:52.950376788Z", created_at: null }),
})

const fakeSumopod = Effect.gen(function* () {
  const seen: Array<Seen> = []
  const next: Array<Reply> = []
  const server = createServer((req, res) => {
    const chunks: Array<Buffer> = []
    req.on("data", (chunk: Buffer) => chunks.push(chunk))
    req.on("end", () => {
      const { method, url: path, headers } = req
      seen.push({ method, path, key: headers["x-api-key"]?.toString(), body: JSON.parse(Buffer.concat(chunks).toString("utf8")) })
      const { order_id, success_return_url: back } = seen.at(-1)?.body ?? {}
      const refused = seen.filter((s) => s.body.order_id === order_id).length > 1 ? { status: 409, body: '{"error":"order_id already exists"}' } : typeof back === "string" && !back.startsWith("https://") ? { status: 400, body: '{"error":"Invalid request body"}' } : undefined
      const { status, body } = next.shift() ?? refused ?? made(seen.length)
      res.writeHead(status, { "content-type": "application/json" }).end(body)
    })
  })
  yield* Effect.acquireRelease(
    Effect.promise(() => new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()))),
    () => Effect.promise(() => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()) })),
  )
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen, next }
})
const open = (url: string, publicUrl = "https://toko.test/") => SumopodGatewayLayer({ key, url, publicUrl })

const payment: NewPayment = { id: "a", orderCode: "RR-ABC", amount: 150_000, method: "qris", description: "Pesanan", expiresAt: NOW + HOUR, language: "id" }

const signed = (body: unknown, id = "msg_1", at = Math.floor(NOW / 1000)) => {
  const payload = typeof body === "string" ? body : JSON.stringify(body)
  const ts = String(at)
  const signature = createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${ts}.${payload}`).digest("base64")
  return { payload, headers: { "svix-id": id, "svix-timestamp": ts, "svix-signature": `v1,${signature}` } }
}
const event = (payment_id: string, amount: number, type = "completed") => ({
  event_type: `payment.${type}`,
  data: { payment_id, order_id: "INV", amount, fee: 650, net_amount: amount - 650, status: type, payment_method: "qris", paid_at: "2026-06-18T12:00:00Z" },
})

layer(freshDatabase)("membuat tagihan SumoPod", (it) => {
  const use = <A, E>(work: (fake: Effect.Success<typeof fakeSumopod>, gateway: PaymentGateway["Service"]) => Effect.Effect<A, E>, publicUrl?: string) =>
    Effect.scoped(Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const fake = yield* fakeSumopod
      return yield* Effect.flatMap(PaymentGateway, (gateway) => work(fake, gateway)).pipe(Effect.provide(open(fake.url, publicUrl)))
    }))

  it.effect("alamat, kunci, dan badannya sesuai dokumentasi, tanpa data pelanggan", () =>
    use(({ seen }, gateway) =>
      Effect.gen(function* () {
        assert.deepStrictEqual(yield* gateway.create(payment), { transactionId: "bayar-1", link: "https://pay.sumopod.com/pay/bayar-1", code: "1308300301295957" })
        const { order_id: id, ...body } = seen[0]?.body ?? {}
        assert.match(String(id), /^RR-ABC-[0-9a-f]{6}$/)
        assert.deepStrictEqual(seen.map((s) => ({ ...s, body })), [{
          method: "POST",
          path: "/api/v1/payments",
          key,
          body: {
            amount: 150_000,
            currency: "IDR",
            expires_in_hours: 1,
            success_return_url: "https://toko.test/pesanan/RR-ABC",
            cancel_return_url: "https://toko.test/pesanan/RR-ABC",
            payment_method_type_code: "QRIS",
          },
        }])
      })))

  it.effect("lamanya selalu jam bulat antara 1 dan 24", () =>
    use(({ seen }, gateway) =>
      Effect.gen(function* () {
        for (const left of [-HOUR, HOUR - 1, HOUR + 1, 72 * HOUR]) yield* gateway.create({ ...payment, expiresAt: NOW + left })
        assert.deepStrictEqual(seen.map((s) => s.body.expires_in_hours), [1, 1, 2, 24])
      })))

  it.effect("tagihan yang sama dibuat dua kali, dan toko tanpa https: keduanya tetap diterima", () =>
    use(({ seen }, gateway) =>
      Effect.gen(function* () {
        yield* gateway.create(payment)
        assert.strictEqual((yield* gateway.create(payment)).transactionId, "bayar-2")
        assert.isFalse("success_return_url" in (seen[0]?.body ?? {}))
      }), "http://localhost:3000"))

  it.effect("kode yang jenisnya belum dikenal tidak ditampilkan; tautannya tetap ada", () =>
    use(({ next }, gateway) =>
      Effect.gen(function* () {
        next.push(made(1, { payment_code: "19d08608aec965d9", payment_code_type: "QR_TEXT" }), made(2, { payment_code: "gojek://bayar", payment_code_type: "DEEPLINK" }), made(3, { payment_code: "" , payment_code_type: "QR_TEXT" }))
        const codes = yield* Effect.replicateEffect(gateway.create(payment), 3)
        assert.deepStrictEqual(codes.map((c) => c.code), ["19d08608aec965d9", null, null])
        assert.strictEqual(codes[1]?.link, "https://pay.sumopod.com/pay/bayar-2")
      })))

  it.effect("jawaban tanpa kode bayar, seperti di skema resminya, tetap diterima", () =>
    use(({ next }, gateway) =>
      Effect.gen(function* () {
        next.push(made(9, {}))
        assert.deepStrictEqual(yield* gateway.create(payment), { transactionId: "bayar-9", link: "https://pay.sumopod.com/pay/bayar-9", code: null })
      })))

  it.effect("ditolak atau jawabannya aneh: gagal tanpa diulang, karena bisa membuat dua tagihan", () =>
    use(({ next, seen }, gateway) =>
      Effect.gen(function* () {
        const bad: ReadonlyArray<Reply> = [{ status: 401, body: '{"message":"No API key found in request"}' }, { status: 500, body: "" }, { status: 200, body: "bukan json" }, { status: 200, body: '{"payment_id":"x"}' }]
        for (const reply of bad) {
          next.push(reply)
          assert.instanceOf(yield* Effect.flip(gateway.create(payment)), GatewayUnavailable)
        }
        assert.strictEqual(seen.length, bad.length)
      })))
})

it("tanda tangan: cocok dengan contoh Svix, dan ditolak kalau ada yang berubah", () => {
  const sample = { "svix-id": "msg_loFOjxBNrRLzqYUf", "svix-timestamp": "1731705121", "svix-signature": "v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=" }
  const raw = '{"event_type":"ping","data":{"success":true}}'
  const known = "whsec_plJ3nmyCDGBKInavdOK15jsl"
  assert.isTrue(sumopodSigned(known, sample, raw))
  assert.isTrue(sumopodSigned(known, { ...sample, "svix-signature": `v1,bGFtYQ== ${sample["svix-signature"]}` }, raw))
  assert.isFalse(sumopodSigned(known, sample, raw.replace("true", "true ")))
  assert.isFalse(sumopodSigned(known, { ...sample, "svix-id": "msg_lain" }, raw))
  assert.isFalse(sumopodSigned(known, { ...sample, "svix-timestamp": "1731705122" }, raw))
  assert.isFalse(sumopodSigned("whsec_bGFpbg==", sample, raw))
  assert.isFalse(sumopodSigned("", sample, raw))
  for (const signature of ["", "v1", "v1,", ",", "v2,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0="]) assert.isFalse(sumopodSigned(known, { ...sample, "svix-signature": signature }, raw), signature)
})

it("nomor pembayaran dari badan yang rusak menjadi null", () => {
  assert.strictEqual(sumopodPaymentId(event("p-1", 1)), "p-1")
  for (const body of [null, "x", [], {}, { data: null }, { data: { payment_id: 7 } }, { data: { payment_id: "" } }]) assert.isNull(sumopodPaymentId(body))
})

const NoSimulation = Layer.succeed(SandboxPayments, SandboxPayments.of({ settle: () => Effect.void }))
class Fake extends Context.Service<Fake, Effect.Success<typeof fakeSumopod>>()("@rent/api/test/Fake") {}
const FakeLayer = Layer.effect(Fake, fakeSumopod)
const Sumopod = Layer.unwrap(Effect.map(Fake, ({ url }) => Layer.merge(open(url), NoSimulation)))

layer(serverWith(Sumopod.pipe(Layer.provide(FakeLayer))).pipe(Layer.provideMerge(FakeLayer)))("pesanan yang dibayar lewat SumoPod", (it) => {
  const ordered = Effect.fnUntraced(function* (name: string) {
    yield* TestClock.setTime(NOW)
    const client = yield* makeClient
    const created = yield* client.orders.create({ payload: order(name) })
    const [bill] = yield* (yield* Ledger).unpaid(created.code)
    const params = { code: created.code }
    return { client, created, params, id: bill?.transactionId ?? "", total: created.quote.total, status: Effect.map(client.orders.get({ params }), (o) => o.status) }
  })

  it.effect("tautan dan kode bayarnya sampai ke halaman pesanan, dan hilang setelah lunas", () =>
    Effect.gen(function* () {
      const { client, created, params, id, total } = yield* ordered("tautan")
      assert.strictEqual(created.payLink, `https://pay.sumopod.com/pay/${id}`)
      assert.strictEqual(created.payCode, "1308300301295957")
      yield* client.webhooks.sumopod(signed(event(id, total)))
      const paid = yield* client.orders.get({ params })
      assert.deepStrictEqual([paid.status, paid.payLink, paid.payCode], ["paid", null, null])
      assert.match(paid.invoice ?? "", /^INV\//)
    }))

  it.effect("SumoPod tidak menjawab: pesanannya tersimpan sekali, dan tagihannya bisa dibuat ulang", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW)
      const client = yield* makeClient
      const { next } = yield* Fake
      const sql = yield* Database
      const codes = Effect.map(sql<{ code: string }>`select code from orders where idempotency_key = 'mati'`, (rows) => rows.map((r) => r.code))
      const down = { status: 503, body: "" }

      next.push(down)
      assert.strictEqual((yield* Effect.flip(client.orders.create({ payload: order("mati") })))._tag, "GatewayUnavailable")
      const [code = ""] = yield* codes
      const waiting = yield* client.orders.get({ params: { code } })
      assert.deepStrictEqual([waiting.status, waiting.payLink, waiting.payCode], ["awaiting_payment", null, null])

      next.push(down)
      assert.strictEqual((yield* Effect.flip(client.orders.confirmPayment({ params: { code } })))._tag, "GatewayUnavailable")
      const opened = yield* client.orders.confirmPayment({ params: { code } })
      assert.match(opened.payLink ?? "", /^https:\/\/pay\.sumopod\.com\//)
      assert.strictEqual((yield* client.orders.create({ payload: order("mati") })).code, code)
      assert.deepStrictEqual(yield* codes, [code])
    }))

  it.effect("yang tidak bertanda tangan ditolak dan tidak disimpan", () =>
    Effect.gen(function* () {
      const { client, params, id, total, status } = yield* ordered("palsu")
      const sql = yield* Database
      const good = signed(event(id, total))
      const forged = [{ ...good, headers: { ...good.headers, "svix-signature": "v1,cGFsc3U=" } }, { ...good, payload: good.payload.replace("qris", "va") }]
      for (const call of forged) assert.strictEqual((yield* Effect.flip(client.webhooks.sumopod(call)))._tag, "NotSigned")
      assert.strictEqual((yield* sql`select 1 from webhook_calls where transaction_id = ${id}`).length, 0)
      yield* client.orders.confirmPayment({ params })
      yield* client.sandbox.pay({ params })
      assert.strictEqual(yield* status, "awaiting_payment")
    }))

  it.effect("kabar gagal, kedaluwarsa, uji coba, dan uang yang kurang tidak membuat lunas", () =>
    Effect.gen(function* () {
      const { client, params, id, total, status } = yield* ordered("bukan-lunas")
      const calls = [event(id, total, "failed"), event(id, total, "expired"), event(id, total - 1), { event_type: "payment.test", data: { message: "halo" } }, event("tidak-dikenal", total), "bukan json"]
      for (const [n, body] of calls.entries()) assert.deepStrictEqual(yield* client.webhooks.sumopod(signed(body, `msg_${n}`)), { received: true })
      yield* client.orders.confirmPayment({ params })
      assert.strictEqual(yield* status, "awaiting_payment")
    }))

  it.effect("kabar yang sama datang berkali-kali: lunas sekali", () =>
    Effect.gen(function* () {
      const { client, params, id, total } = yield* ordered("berkali-kali")
      yield* Effect.all([1, 2, 3].map(() => client.webhooks.sumopod(signed(event(id, total)))), { concurrency: "unbounded" })
      const paid = yield* client.orders.get({ params })
      assert.strictEqual(paid.events.filter((e) => e.status === "paid").length, 1)
      assert.deepStrictEqual(paid.refunds, [])
      moneyAccounted(paid, total)
    }))

  it.effect("kabarnya lebih cepat daripada catatan tagihannya: ditemukan pencocokan berkala", () =>
    Effect.gen(function* () {
      const { client, params, id, total, status } = yield* ordered("terlalu-cepat")
      const sql = yield* Database
      yield* sql`update payments set transaction_id = null where transaction_id = ${id}`
      yield* client.webhooks.sumopod(signed(event(id, total)))
      assert.strictEqual(yield* status, "awaiting_payment")
      yield* sql`update payments set transaction_id = ${id} where order_code = ${params.code}`
      yield* (yield* Ordering).reconcile
      assert.strictEqual(yield* status, "paid")
    }))

  it.effect("dibayar di menit terakhir, kabarnya baru sampai setelah pesanannya kedaluwarsa: tetap jadi pesanan", () =>
    Effect.gen(function* () {
      const { client, params, id, total, status } = yield* ordered("telat")
      yield* TestClock.setTime(NOW + HOUR + 60_000)
      yield* (yield* Ordering).expireDue
      assert.strictEqual(yield* status, "expired")
      yield* client.webhooks.sumopod(signed(event(id, total), "msg_late", Math.floor((NOW + HOUR + 60_000) / 1000)))
      const paid = yield* client.orders.get({ params })
      assert.strictEqual(paid.status, "paid")
      moneyAccounted(paid, total)
    }))
})
