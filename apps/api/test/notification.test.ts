import "./published.ts"
import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { type Server, createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { assert, describe, it, layer } from "@effect/vitest"
import type { OutgoingMessage } from "@rent/api-contract"
import { type Order, type OrderStatus, MessageTemplate as Templates, messageChannels } from "@rent/domain"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { TestClock } from "effect/testing"
import { Database } from "../src/db/index.ts"
import { type ComposeOptions, compose, composeCode } from "../src/modules/notification/content.ts"
import { DeliveryFailed, Deliverer, DirectMail, MessageOrders, Notifications } from "../src/modules/notification/index.ts"
import { mailpitDeliverer, mailpitDirect, n8nDeliverer, resendDirect } from "../src/modules/notification/deliverers.ts"
import { freshDatabase } from "./database.ts"
import { NOW, sampleOrder, saveSample } from "./sample.ts"

const settings: ComposeOptions = { publicUrl: "https://reroute.test/", cmsUrl: "https://cms.reroute.test/", staffEmail: "staf@reroute.test" }

const rich = sampleOrder({
  code: "RR-KAYA0001",
  invoice: "INV/2026/12/0001",
  shipment: "JP-778812",
  esims: ["QR-RAHASIA-123"],
  refunds: [{ id: "r1", cause: "cancelled", amount: 150_000, state: "sent", createdAt: NOW, sentAt: NOW }],
})
const office = sampleOrder({ code: "RR-KANTOR01", delivery: { method: "office" } })
const emailOnly = sampleOrder({ code: "RR-SURAT001", delivery: { method: "email" } })
const variants = [sampleOrder(), rich, office, emailOnly]

describe("isi pesan (compose)", () => {
  for (const template of Templates.literals) {
    for (const channel of messageChannels[template]) {
      it(`${template} lewat ${channel}: lengkap, tanpa undefined atau null`, () => {
        for (const order of variants) {
          const message = compose(template, channel, order, settings)
          for (const part of [message.subject, message.text, message.html, message.to]) {
            assert.isTrue(part.trim().length > 0, `${template}/${channel} kosong`)
            for (const bad of ["undefined", "null", "NaN", "[object"]) assert.isFalse(part.includes(bad), `${template}/${channel} memuat ${bad}`)
          }
          if (channel === "email") assert.isTrue(message.html.includes("<!DOCTYPE html>"))
        }
      })
    }
  }

  it("pesan pelanggan memakai kalimat tanpa seruan dan tanpa tanda pisah panjang", () => {
    for (const template of Templates.literals.filter((t) => !t.startsWith("staff_"))) {
      for (const channel of messageChannels[template]) {
        const text = compose(template, channel, rich, settings).text
        assert.isFalse(text.includes("!"), `${template}: ada seruan`)
        assert.isFalse(text.includes("\u2014") || text.includes("\u2013"), `${template}: ada tanda pisah`)
      }
    }
  })

  it("pesan staf dikirim ke staf, dan tidak memakai nama pelanggan", () => {
    for (const template of ["staff_refund_ready", "staff_issue_failed", "staff_unit_missing"] as const) {
      const message = compose(template, "email", rich, settings)
      assert.strictEqual(message.to, settings.staffEmail)
      assert.isFalse(message.text.includes("Rani"))
    }
  })

  it("tautan pesanan memakai alamat toko tanpa garis miring ganda", () => {
    const message = compose("shipped", "whatsapp", rich, settings)
    assert.isTrue(message.text.includes("https://reroute.test/pesanan/RR-KAYA0001"))
    assert.isFalse(message.text.includes("//pesanan"))
  })

  it("order_paid menyebut invoice dan tautannya", () => {
    const message = compose("order_paid", "email", rich, settings)
    assert.isTrue(message.text.includes("INV/2026/12/0001"))
    assert.isTrue(message.text.includes("https://reroute.test/pesanan/RR-KAYA0001/invoice"))
  })

  it("pesanan berbahasa Inggris mendapat pesan Inggris, dan tautannya ke halaman Inggris", () => {
    const indonesian = /\b(yang|dan|untuk|kamu|sudah|belum|tidak|pesanan|modemmu|pukul|Januari|perjalananmu|lantai|sampai)\b/i
    for (const template of Templates.literals.filter((t) => !t.startsWith("staff_"))) {
      for (const channel of messageChannels[template]) {
        for (const order of variants) {
          const { subject, text } = compose(template, channel, { ...order, language: "en" }, settings, "The unit was swapped.")
          const prose = `${subject} ${text}`.replaceAll(/https:\S+/g, "")
          assert.isFalse(indonesian.test(prose), `${template}/${channel}: ${indonesian.exec(prose)?.[0]}`)
          assert.isFalse(/[!\u2013\u2014]/.test(prose), `${template}/${channel}`)
          assert.include(text, `https://reroute.test/en/pesanan/${order.code}`)
        }
      }
    }
  })

  it("nama bulan, jam, dan jumlah uang mengikuti bahasanya", () => {
    const { text } = compose("order_created", "email", { ...rich, language: "en" }, settings)
    assert.include(text, "Pay before 11:00 Jakarta time on 26 December 2026")
    assert.include(compose("refund_sent", "email", { ...rich, language: "en" }, settings).text, "Rp150,000")
    assert.include(compose("refund_sent", "email", rich, settings).text, "Rp150.000")
  })

  it("kode masuk ditulis dalam bahasa halamannya", () => {
    const contact = { channel: "email", value: "rani@example.com" } as const
    assert.strictEqual(composeCode(contact, "123456", "en").subject, "123456 is your Reroute sign-in code")
    assert.strictEqual(composeCode(contact, "123456").subject, "123456 adalah kode masukmu di Reroute")
  })

  it("esim_issued tidak memuat isi kode QR", () => {
    const message = compose("esim_issued", "email", rich, settings)
    assert.isFalse(message.text.includes("QR-RAHASIA"))
    assert.isFalse(message.html.includes("QR-RAHASIA"))
    assert.isTrue(message.text.includes("https://reroute.test/pesanan/RR-KAYA0001"))
  })

  it("esim_issued untuk beberapa orang menyebut jumlahnya, tetap tanpa isi kodenya", () => {
    const { text } = compose("esim_issued", "email", { ...rich, esims: ["QR-RAHASIA-1", "QR-RAHASIA-2"] }, settings)
    assert.include(text, "2 eSIM untuk pesanan RR-KAYA0001")
    assert.include(text, "satu untuk setiap HP")
    assert.notInclude(text, "QR-RAHASIA")
  })

  it("pembeli eSIM dan SIM Card tidak dikabari soal modem", () => {
    const esim = sampleOrder({ plan: { id: "e", kind: "esim", tier: "go", days: 7, price: 85_000, data: "daily", gb: 1 }, delivery: { method: "email" }, esims: ["QR-1"] })
    const sim = sampleOrder({ plan: { id: "s", kind: "sim", days: 7, price: 49_000, data: "daily", gb: 1 } })
    for (const template of ["order_created", "pay_soon", "order_paid", "order_expired", "late_payment", "refund_sent", "account_needed", "order_cancelled", "review", "shipped", "ready_for_pickup"] as const)
      for (const order of [esim, sim])
        for (const channel of messageChannels[template]) assert.notMatch(compose(template, channel, { ...order, refunds: rich.refunds }, settings).text, /modem/i, `${template} ${order.plan.kind}`)
  })

  it("overdue menyebut denda per hari, shipped menyebut resi, refund_sent menyebut jumlah", () => {
    assert.isTrue(compose("overdue", "whatsapp", rich, settings).text.includes("Rp50.000"))
    assert.isTrue(compose("shipped", "whatsapp", rich, settings).text.includes("JP-778812"))
    assert.isTrue(compose("refund_sent", "email", rich, settings).text.includes("Rp150.000"))
  })

  it("ready_for_pickup menyebut booth dan jamnya dari katalog, atau kantor kalau dikirim ke kantor", () => {
    const booth = compose("ready_for_pickup", "email", rich, settings).text
    assert.isTrue(booth.includes("Soekarno-Hatta Terminal 3"))
    assert.isTrue(booth.includes("buka 24 jam"))
    assert.isTrue(compose("ready_for_pickup", "email", office, settings).text.includes("Gedung Reroute lantai 2"))
  })

  it("nama pelanggan di-escape di HTML", () => {
    const hostile = sampleOrder({ code: "RR-ESC00001", customer: { name: "<img src=x onerror=1> Budi", email: "budi@example.com", whatsapp: "0812 3456 7890" } })
    const message = compose("order_created", "email", hostile, settings)
    assert.isFalse(message.html.includes("<img"))
    assert.isTrue(message.html.includes("&lt;img"))
  })

  it("nomor WhatsApp dinormalkan ke 62 dan email ke huruf kecil", () => {
    assert.strictEqual(compose("shipped", "whatsapp", rich, settings).to, "6281234567890")
    const upper = sampleOrder({ code: "RR-HURUF001", customer: { name: "Rani", email: "Rani@Example.com", whatsapp: "0812 3456 7890" } })
    assert.strictEqual(compose("order_created", "email", upper, settings).to, "rani@example.com")
  })
})

const harness = {
  mode: "sent" as "sent" | "accepted" | "fail",
  failTo: "",
  delivered: [] as Array<OutgoingMessage>,
  calls: 0,
}
const reset = (mode: "sent" | "accepted" | "fail" = "sent") => {
  harness.mode = mode
  harness.failTo = ""
  harness.delivered.length = 0
  harness.calls = 0
}

const FakeDeliverer = Layer.succeed(
  Deliverer,
  Deliverer.of({
    deliver: (message) =>
      Effect.suspend(() => {
        harness.calls++
        if (harness.mode === "fail" || (harness.failTo !== "" && message.to === harness.failTo)) {
          return Effect.fail(new DeliveryFailed({ reason: "tiruan" }))
        }
        harness.delivered.push(message)
        return Effect.succeed(harness.mode === "accepted" ? ("accepted" as const) : ("sent" as const))
      }),
  }),
)

const orders = new Map<string, Order>()
const FakeOrders = Layer.succeed(MessageOrders, MessageOrders.of({ find: (code) => Effect.sync(() => orders.get(code) ?? null) }))

const begin = Effect.fnUntraced(function* (mode: "sent" | "accepted" | "fail" = "sent") {
  yield* TestClock.setTime(NOW)
  reset(mode)
  const sql = yield* Database
  yield* sql`delete from messages`.pipe(Effect.orDie)
})

const place = Effect.fnUntraced(function* (code: string, status: OrderStatus = "awaiting_payment", email = "rani@example.com") {
  const base = sampleOrder({ code, status })
  const order = { ...base, customer: { ...base.customer, email } }
  orders.set(code, order)
  yield* saveSample(order, status)
})

const setStatus = (code: string, status: OrderStatus) => {
  const current = orders.get(code)
  if (current) orders.set(code, { ...current, status })
}

const stateRows = Effect.fnUntraced(function* (code: string) {
  const sql = yield* Database
  return yield* sql<{ readonly template: string; readonly channel: string; readonly state: string; readonly attempts: number; readonly sendAfter: Date }>`
    select template, channel, state, attempts, send_after from messages where order_code = ${code} order by template, channel`.pipe(Effect.orDie)
})

const stack = Notifications.layer(settings).pipe(Layer.provide(Layer.mergeAll(FakeOrders, FakeDeliverer)), Layer.provideMerge(freshDatabase))

layer(stack)("pesan: antrean dan pengiriman", (it) => {
  it.effect("write: satu baris per kanal, dan tidak diantrekan dua kali", () =>
    Effect.gen(function* () {
      yield* begin()
      yield* place("RR-ANTRE001")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_paid", orderCode: "RR-ANTRE001" })
      yield* notify.write({ template: "order_paid", orderCode: "RR-ANTRE001" })
      yield* notify.write({ template: "pay_soon", orderCode: "RR-ANTRE001", key: "2027-01-01" })
      const rows = yield* stateRows("RR-ANTRE001")
      assert.strictEqual(rows.length, 4)
      assert.strictEqual(rows.filter((r) => r.template === "order_paid").length, 2)
      const sql = yield* Database
      const keys = yield* sql<{ readonly dedupeKey: string }>`select dedupe_key from messages where order_code = 'RR-ANTRE001' order by dedupe_key`
      assert.deepStrictEqual([...new Set(keys.map((k) => k.dedupeKey))], ["RR-ANTRE001", "RR-ANTRE001:2027-01-01"])
    }))

  it.effect("dispatch: sent selesai, accepted menunggu laporan n8n", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("sent")
      yield* place("RR-KIRIM001")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_created", orderCode: "RR-KIRIM001" })
      assert.strictEqual(yield* notify.dispatch, 1)
      assert.strictEqual((yield* stateRows("RR-KIRIM001"))[0]?.state, "sent")

      reset("accepted")
      yield* place("RR-KIRIM002")
      yield* notify.write({ template: "esim_issued", orderCode: "RR-KIRIM002" })
      yield* notify.dispatch
      assert.strictEqual((yield* stateRows("RR-KIRIM002"))[0]?.state, "sending")
      assert.strictEqual((yield* stateRows("RR-KIRIM002"))[0]?.attempts, 1)
    }))

  it.effect("dua dispatch bersamaan: tiap pesan terkirim tepat sekali", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("sent")
      const codes = Array.from({ length: 30 }, (_, i) => `RR-BARENG${String(i).padStart(2, "0")}`)
      const notify = yield* Notifications
      for (const code of codes) {
        yield* place(code)
        yield* notify.write({ template: "order_created", orderCode: code })
      }
      yield* Effect.all([notify.dispatch, notify.dispatch], { concurrency: "unbounded" })
      yield* notify.dispatch
      assert.strictEqual(harness.delivered.length, 30)
      assert.strictEqual(new Set(harness.delivered.map((m) => m.id)).size, 30)
    }))

  it.effect("pengingat: modem sudah kembali sebelum giliran kirim, pesannya dilewati", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("sent")
      yield* place("RR-LEWAT001", "active")
      const notify = yield* Notifications
      yield* notify.write({ template: "return_soon", orderCode: "RR-LEWAT001" })
      setStatus("RR-LEWAT001", "received")
      yield* notify.dispatch
      assert.strictEqual(harness.calls, 0)
      const rows = yield* stateRows("RR-LEWAT001")
      assert.isTrue(rows.every((r) => r.state === "skipped"))
    }))

  it.effect("pay_soon: sudah lunas, tidak dikirim, dan open tidak mengembalikan isinya", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("sent")
      yield* place("RR-LUNAS001")
      const notify = yield* Notifications
      yield* notify.write({ template: "pay_soon", orderCode: "RR-LUNAS001" })
      setStatus("RR-LUNAS001", "paid")
      const sql = yield* Database
      const [email] = yield* sql<{ readonly id: string }>`select id from messages where order_code = 'RR-LUNAS001' and channel = 'email'`
      assert.strictEqual(yield* notify.open(email?.id ?? ""), null)
      assert.strictEqual(harness.calls, 0)
      const rows = yield* stateRows("RR-LUNAS001")
      assert.strictEqual(rows.find((r) => r.channel === "email")?.state, "skipped")
      assert.strictEqual(rows.find((r) => r.channel === "whatsapp")?.state, "queued")
    }))

  it.effect("DeliveryFailed: coba lagi setelah 1 menit, bukan langsung, lalu sekali lagi", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("fail")
      yield* place("RR-GAGAL001")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_expired", orderCode: "RR-GAGAL001" })
      yield* notify.dispatch
      const [first] = yield* stateRows("RR-GAGAL001")
      assert.strictEqual(first?.state, "queued")
      assert.strictEqual(first?.attempts, 1)
      assert.strictEqual(yield* notify.dispatch, 0)

      yield* TestClock.adjust("1 minute")
      yield* notify.dispatch
      assert.strictEqual((yield* stateRows("RR-GAGAL001"))[0]?.attempts, 2)
      yield* TestClock.adjust("1 minute")
      assert.strictEqual(yield* notify.dispatch, 0)
      yield* TestClock.adjust("1 minute")
      yield* notify.dispatch
      assert.strictEqual((yield* stateRows("RR-GAGAL001"))[0]?.attempts, 3)
    }))

  it.effect("setelah 8 kali percobaan gagal menjadi failed dan tidak dicoba lagi", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("fail")
      yield* place("RR-HABIS001")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_expired", orderCode: "RR-HABIS001" })
      for (let i = 0; i < 8; i++) {
        yield* notify.dispatch
        yield* TestClock.adjust("3 hours")
      }
      const [row] = yield* stateRows("RR-HABIS001")
      assert.strictEqual(row?.state, "failed")
      assert.strictEqual(row?.attempts, 8)
      const before = harness.calls
      yield* notify.dispatch
      assert.strictEqual(harness.calls, before)
    }))

  it.effect("satu pesan yang gagal tidak menghentikan yang lain", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("sent")
      harness.failTo = "gagal@example.com"
      yield* place("RR-CAMPUR01", "awaiting_payment", "gagal@example.com")
      yield* place("RR-CAMPUR02", "awaiting_payment", "budi@example.com")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_created", orderCode: "RR-CAMPUR01" })
      yield* notify.write({ template: "order_created", orderCode: "RR-CAMPUR02" })
      yield* notify.dispatch
      assert.strictEqual((yield* stateRows("RR-CAMPUR01"))[0]?.state, "queued")
      assert.strictEqual((yield* stateRows("RR-CAMPUR02"))[0]?.state, "sent")
    }))

  it.effect("sent dan failed aman dipanggil dua kali, dan tidak menghidupkan pesan yang sudah selesai", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("accepted")
      yield* place("RR-SELESAI1")
      const notify = yield* Notifications
      yield* notify.write({ template: "esim_issued", orderCode: "RR-SELESAI1" })
      yield* notify.dispatch
      const sql = yield* Database
      const [row] = yield* sql<{ readonly id: string }>`select id from messages where order_code = 'RR-SELESAI1'`
      const id = row?.id ?? ""

      yield* notify.failed(id)
      yield* notify.failed(id)
      const afterFail = yield* stateRows("RR-SELESAI1")
      assert.strictEqual(afterFail[0]?.state, "queued")
      assert.strictEqual(afterFail[0]?.attempts, 1)
      const sendAfter = afterFail[0]?.sendAfter.getTime()
      assert.strictEqual((yield* stateRows("RR-SELESAI1"))[0]?.sendAfter.getTime(), sendAfter)

      yield* TestClock.adjust("1 minute")
      yield* notify.dispatch
      yield* notify.sent(id)
      yield* notify.sent(id)
      yield* notify.failed(id)
      assert.strictEqual((yield* stateRows("RR-SELESAI1"))[0]?.state, "sent")
      yield* TestClock.adjust("1 day")
      assert.strictEqual(yield* notify.dispatch, 0)
    }))

  it.effect("n8n tidak melapor: pesan diambil lagi setelah 2 menit, bukan sebelumnya", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("accepted")
      yield* place("RR-DIAM0001")
      const notify = yield* Notifications
      yield* notify.write({ template: "esim_issued", orderCode: "RR-DIAM0001" })
      yield* notify.dispatch
      yield* TestClock.adjust("1 minute")
      assert.strictEqual(yield* notify.dispatch, 0)
      yield* TestClock.adjust("2 minutes")
      assert.strictEqual(yield* notify.dispatch, 1)
      assert.strictEqual((yield* stateRows("RR-DIAM0001"))[0]?.attempts, 2)
    }))

  it.effect("open: isi pesan untuk n8n, lalu null setelah terkirim atau untuk id yang tidak dikenal", () =>
    Effect.gen(function* () {
      yield* begin()
      reset("accepted")
      yield* place("RR-BUKA0001")
      const notify = yield* Notifications
      yield* notify.write({ template: "order_created", orderCode: "RR-BUKA0001" })
      const sql = yield* Database
      const [row] = yield* sql<{ readonly id: string }>`select id from messages where order_code = 'RR-BUKA0001'`
      const id = row?.id ?? ""
      const message = yield* notify.open(id)
      assert.isTrue(message !== null)
      assert.strictEqual(message?.id, id)
      assert.strictEqual(message?.template, "order_created")
      assert.strictEqual(message?.to, "rani@example.com")
      assert.isTrue((message?.html ?? "").includes("RR-BUKA0001"))

      assert.strictEqual(yield* notify.open("bukan-uuid"), null)
      yield* notify.sent(id)
      assert.strictEqual(yield* notify.open(id), null)
    }))
})

describe("pengirim lewat HTTP", () => {
  const withServer = (handle: (request: { url: string; headers: Record<string, string | string[] | undefined>; body: string }, respond: (status: number) => void) => void) => {
    const server: Server = createServer((request, response) => {
      const chunks: Array<Buffer> = []
      request.on("data", (chunk: Buffer) => chunks.push(chunk))
      request.on("end", () => {
        handle(
          { url: request.url ?? "", headers: request.headers, body: Buffer.concat(chunks).toString("utf8") },
          (status) => {
            response.writeHead(status, { "content-type": "application/json" })
            response.end("{}")
          },
        )
      })
    })
    return server
  }

  const listen = (server: Server) =>
    new Promise<string>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`))
    })

  const sample: OutgoingMessage = {
    id: "00000000-0000-4000-8000-000000000001",
    template: "order_paid",
    channel: "whatsapp",
    to: "6281234567890",
    subject: "Pembayaranmu sudah kami terima",
    text: "Halo Rani. Rahasia isi pesan.",
    html: "<p>Halo Rani.</p>",
  }

  it.live("mailpit: POST /api/v1/send dengan JSON Mailpit, WhatsApp ke @whatsapp.local", () =>
    Effect.gen(function* () {
      const seen: Array<{ url: string; body: string }> = []
      const server = withServer((request, respond) => {
        seen.push({ url: request.url, body: request.body })
        respond(200)
      })
      const base = yield* Effect.promise(() => listen(server))
      const message = yield* Effect.gen(function* () {
        const deliverer = yield* Deliverer
        return yield* deliverer.deliver(sample)
      }).pipe(Effect.provide(mailpitDeliverer(base, "pesan@reroute.test").pipe(Layer.provide(FetchHttpClient.layer))))
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))

      assert.strictEqual(message, "sent")
      assert.strictEqual(seen[0]?.url, "/api/v1/send")
      const body = JSON.parse(seen[0]?.body ?? "{}")
      assert.deepStrictEqual(body.To, [{ Email: "6281234567890@whatsapp.local" }])
      assert.strictEqual(body.Subject, sample.subject)
      assert.strictEqual(body.Text, sample.text)
      assert.strictEqual(body.HTML, sample.html)
      assert.strictEqual(body.From.Email, "pesan@reroute.test")
    }), 15_000)

  it.live("mailpit: status error menjadi DeliveryFailed", () =>
    Effect.gen(function* () {
      const server = withServer((_request, respond) => respond(500))
      const base = yield* Effect.promise(() => listen(server))
      const result = yield* Effect.gen(function* () {
        const deliverer = yield* Deliverer
        return yield* deliverer.deliver({ ...sample, channel: "email", to: "rani@example.com" })
      }).pipe(Effect.provide(mailpitDeliverer(base, "pesan@reroute.test").pipe(Layer.provide(FetchHttpClient.layer))), Effect.result)
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))
      assert.strictEqual(result._tag, "Failure")
    }), 15_000)

  it.live("mailpit: surat langsung sampai ke email atau nomornya, dan pengirim yang mati dilaporkan", () =>
    Effect.gen(function* () {
      const seen: Array<string> = []
      let status = 200
      const server = withServer((request, respond) => {
        seen.push(request.body)
        respond(status)
      })
      const base = yield* Effect.promise(() => listen(server))
      const outcome = yield* Effect.gen(function* () {
        const mail = yield* DirectMail
        yield* mail.send("email", composeCode({ channel: "email", value: "rani@example.com" }, "012345"))
        yield* mail.send("whatsapp", composeCode({ channel: "whatsapp", value: "6281234567890" }, "012345"))
        status = 500
        return yield* mail.send("email", composeCode({ channel: "email", value: "rani@example.com" }, "012345")).pipe(Effect.flip)
      }).pipe(Effect.provide(mailpitDirect(base, "pesan@reroute.test").pipe(Layer.provide(FetchHttpClient.layer))))
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))

      assert.strictEqual(outcome._tag, "DeliveryFailed")
      const [email, whatsapp] = seen.map((body) => JSON.parse(body))
      assert.deepStrictEqual([email.To, whatsapp.To], [[{ Email: "rani@example.com" }], [{ Email: "6281234567890@whatsapp.local" }]])
      assert.include(email.HTML, "012345")
    }), 15_000)

  it.live("resend: kode masuk dikirim dengan kuncinya, WhatsApp dan jatah yang habis dilaporkan gagal", () =>
    Effect.gen(function* () {
      const seen: Array<{ url: string; body: string }> = []
      let status = 200
      const server = withServer((request, respond) => {
        seen.push({ url: request.url, body: request.body })
        respond(request.headers.authorization === "Bearer re_kunci-tes" ? status : 401)
      })
      const base = yield* Effect.promise(() => listen(server))
      const failed = yield* Effect.gen(function* () {
        const mail = yield* DirectMail
        yield* mail.send("email", composeCode({ channel: "email", value: "rani@example.com" }, "012345"))
        const whatsapp = yield* mail.send("whatsapp", composeCode({ channel: "whatsapp", value: "6281234567890" }, "012345")).pipe(Effect.flip)
        status = 429
        const full = yield* mail.send("email", composeCode({ channel: "email", value: "rani@example.com" }, "012345")).pipe(Effect.flip)
        return [whatsapp._tag, full._tag]
      }).pipe(Effect.provide(resendDirect({ key: "re_kunci-tes", url: `${base}/`, from: "reroute@example.com" }).pipe(Layer.provide(FetchHttpClient.layer))))
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))

      assert.deepStrictEqual(failed, ["DeliveryFailed", "DeliveryFailed"])
      assert.deepStrictEqual(seen.map(({ url }) => url), ["/emails", "/emails"])
      const body = JSON.parse(seen[0]?.body ?? "{}")
      assert.deepStrictEqual([body.from, body.to], ["Reroute <reroute@example.com>", ["rani@example.com"]])
      assert.include(body.subject, "012345")
      assert.include(body.html, "012345")
      assert.include(body.text, "012345")
    }), 15_000)

  it.live("n8n: hanya id, template, dan channel; ditandatangani HMAC; 202 berarti accepted", () =>
    Effect.gen(function* () {
      const key = "kunci-tes-bukan-rahasia"
      const seen: Array<{ url: string; body: string; signature: string | undefined; contentType: string | undefined }> = []
      const server = withServer((request, respond) => {
        seen.push({
          url: request.url,
          body: request.body,
          signature: typeof request.headers["x-reroute-signature"] === "string" ? request.headers["x-reroute-signature"] : undefined,
          contentType: typeof request.headers["content-type"] === "string" ? request.headers["content-type"] : undefined,
        })
        respond(202)
      })
      const base = yield* Effect.promise(() => listen(server))
      const outcome = yield* Effect.gen(function* () {
        const deliverer = yield* Deliverer
        return yield* deliverer.deliver(sample)
      }).pipe(Effect.provide(n8nDeliverer({ url: `${base}/webhook/reroute`, key }).pipe(Layer.provide(FetchHttpClient.layer))))
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))

      assert.strictEqual(outcome, "accepted")
      const sent = seen[0]
      assert.strictEqual(sent?.url, "/webhook/reroute")
      assert.deepStrictEqual(JSON.parse(sent?.body ?? "{}"), { id: sample.id, template: "order_paid", channel: "whatsapp" })
      assert.isFalse((sent?.body ?? "").includes("Rahasia"))
      assert.isFalse((sent?.body ?? "").includes("6281234567890"))
      assert.strictEqual(sent?.signature, createHmac("sha256", key).update(sent?.body ?? "").digest("hex"))
      assert.strictEqual(sent?.contentType?.startsWith("application/json"), true)
    }), 15_000)

  it.live("n8n: status error menjadi DeliveryFailed", () =>
    Effect.gen(function* () {
      const server = withServer((_request, respond) => respond(401))
      const base = yield* Effect.promise(() => listen(server))
      const result = yield* Effect.gen(function* () {
        const deliverer = yield* Deliverer
        return yield* deliverer.deliver(sample)
      }).pipe(Effect.provide(n8nDeliverer({ url: base, key: "k" }).pipe(Layer.provide(FetchHttpClient.layer))), Effect.result)
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))
      assert.strictEqual(result._tag, "Failure")
    }), 15_000)

  it.live("n8n: tidak menjawab dalam 10 detik menjadi DeliveryFailed", () =>
    Effect.gen(function* () {
      const server = createServer(() => undefined)
      const base = yield* Effect.promise(() => listen(server))
      const result = yield* Effect.gen(function* () {
        const deliverer = yield* Deliverer
        return yield* deliverer.deliver(sample)
      }).pipe(Effect.provide(n8nDeliverer({ url: base, key: "k" }).pipe(Layer.provide(FetchHttpClient.layer))), Effect.result)
      server.closeAllConnections()
      yield* Effect.promise(() => new Promise<void>((resolve) => server.close(() => resolve())))
      assert.strictEqual(result._tag, "Failure")
    }), 25_000)
})

describe("berkas workflow n8n", () => {
  const folder = fileURLToPath(new URL("../../../tools/n8n/workflow/", import.meta.url))
  const load = (name: string) => JSON.parse(readFileSync(join(folder, name), "utf8")) as Workflow

  for (const name of ["kirim-pesan.json", "laporan-harian.json"]) {
    it(`${name}: JSON sah, sambungan menunjuk node yang ada, dan referensi $('...') ada`, () => {
      const flow = load(name)
      const names = flow.nodes.map((node) => node.name)
      assert.strictEqual(new Set(names).size, names.length, "nama node ganda")
      assert.strictEqual(new Set(flow.nodes.map((node) => node.id)).size, flow.nodes.length, "id node ganda")

      for (const [from, outputs] of Object.entries(flow.connections)) {
        assert.isTrue(names.includes(from), `sambungan dari node yang tidak ada: ${from}`)
        for (const output of outputs.main) {
          for (const target of output) assert.isTrue(names.includes(target.node), `${from} menunjuk node yang tidak ada: ${target.node}`)
        }
      }

      for (const node of flow.nodes) {
        const text = JSON.stringify(node)
        for (const [, referenced] of text.matchAll(/\$\('([^']+)'\)/g)) {
          assert.isTrue(names.includes(referenced ?? ""), `${node.name} merujuk node yang tidak ada: ${referenced}`)
        }
      }
    })

    it(`${name}: kunci hanya dari $env, tidak tertulis di berkas`, () => {
      const text = readFileSync(join(folder, name), "utf8")
      assert.isFalse(/[0-9a-f]{32,}|sk_live|Bearer [A-Za-z0-9]/.test(text))
      for (const header of text.matchAll(/"name": "(x-reroute-key|Authorization|x-reroute-signature)",\s*"value": "([^"]*)"/g)) {
        assert.isTrue(header[2]?.includes("$env."), `${header[1]} tanpa $env`)
      }
    })
  }

  it("kirim-pesan.json: webhook POST /reroute, dan cabang gagal ke /failed", () => {
    const flow = load("kirim-pesan.json")
    const webhook = flow.nodes.find((node) => node.name === "Webhook")
    assert.strictEqual(webhook?.parameters.path, "reroute")
    assert.strictEqual(webhook?.parameters.httpMethod, "POST")
    const failed = flow.nodes.find((node) => node.name === "Tandai gagal")
    assert.isTrue(String(failed?.parameters.url).endsWith("/failed"))
    const sources = Object.entries(flow.connections).filter(([, out]) => out.main.some((o) => o.some((t) => t.node === "Tandai gagal"))).map(([from]) => from)
    assert.deepStrictEqual(sources.sort(), ["Ambil isi", "Kirim WhatsApp", "Kirim email", "WhatsApp simulasi"])
  })

  it("laporan-harian.json: jadwal 20.00 dengan zona Asia/Jakarta, hanya membaca API", () => {
    const flow = load("laporan-harian.json")
    const trigger = flow.nodes.find((node) => node.name === "Jadwal 20.00 WIB")
    assert.deepStrictEqual(trigger?.parameters.rule, { interval: [{ field: "cronExpression", expression: "0 20 * * *" }] })
    assert.strictEqual(flow.settings.timezone, "Asia/Jakarta")
    const writes = flow.nodes.filter((node) => node.parameters.method === "POST")
    assert.strictEqual(writes.length, 0)
  })
})

interface Workflow {
  readonly nodes: ReadonlyArray<{ readonly id: string; readonly name: string; readonly parameters: Record<string, unknown> & { readonly url?: unknown; readonly path?: unknown; readonly httpMethod?: unknown; readonly method?: unknown; readonly rule?: unknown } }>
  readonly connections: Record<string, { readonly main: ReadonlyArray<ReadonlyArray<{ readonly node: string }>> }>
  readonly settings: { readonly timezone: string }
}
