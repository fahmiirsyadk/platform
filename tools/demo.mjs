const base = `${process.env.WEB_URL ?? "http://localhost:3000"}/api`
const staff = process.env.STAFF_EMAIL || "staf@reroute.test"
let cookie = ""

async function call(path, body) {
  const answer = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", cookie },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const text = await answer.text()
  if (!answer.ok) throw new Error(`${path} menjawab ${answer.status}: ${text.slice(0, 200)}`)
  const [session] = answer.headers.getSetCookie()
  if (session) cookie = session.split(";")[0]
  return text === "" ? null : JSON.parse(text)
}
const stop = (message) => {
  console.error(message)
  process.exit(1)
}

const inDays = (days) => new Date(Date.now() + (7 * 60 + days * 24 * 60) * 60_000).toISOString().slice(0, 10)
const { data } = await call("/catalog").catch((error) => stop(`API belum bisa dihubungi di ${base}. ${error.message}`))
const plansOf = (destination, kind) => data.plans.filter(({ at, plan }) => at === destination && plan.kind === kind).map(({ plan }) => plan)
const wifi = (destination, tier, start, days, quantity = 1) => ({
  destination,
  planId: plansOf(destination, "wifi").find((plan) => plan.tier === tier).id,
  quantity,
  start: inDays(start),
  end: inDays(start + days - 1),
})
const fixed = (destination, kind, days) => ({ destination, planId: plansOf(destination, kind).find((plan) => plan.days === days).id, quantity: 1 })

const booth = { method: "booth", boothId: data.booths[0].id }
const courier = (name, phone) => ({
  method: "courier",
  address: { kind: "rumah", name, phone, province: "Jawa Barat", city: "Kota Bandung", district: "Coblong", village: "Dago", postal: "40135", street: "Jalan Contoh No. 1", note: "" },
})

await call("/account/code", { contact: staff }).catch((error) => stop(error.message.includes("CodeTooSoon") ? "Kode masuk staf baru saja diminta. Tunggu setengah menit, lalu coba lagi." : error.message))
const { code: door } = await call("/sandbox/inbox", { contact: staff })
if (!door) stop("API tidak sedang dalam mode simulasi, jadi tidak diisi.")
await call("/account/session", { contact: staff, code: door })

const act = (code, action, more = {}) => call(`/staff/orders/${code}/act`, { action, ...more })
const advance = (code) => call(`/sandbox/orders/${code}/advance`, {})
const prepare = (code) => act(code, "prepare")
const ready = async (code) => (await prepare(code), act(code, "ready"))
const rented = async (code) => (await ready(code), await act(code, "handover"), advance(code))
const returned = async (code) => (await rented(code), await call(`/orders/${code}/return-proof`, { receipt: "JNE-CONTOH-01" }), act(code, "receive"))

const orders = [
  ["Rina", wifi("japan", "savvy", 8, 5), booth, "baru dibayar, menunggu disiapkan"],
  ["Budi", wifi("south-korea", "plus", 9, 7, 2), "courier", "sedang disiapkan, dua modem", prepare],
  ["Sari", wifi("singapore", "savvy", 4, 3), booth, "siap diambil di booth", ready],
  ["Dewi", wifi("japan", "plus", 5, 6), booth, "modemnya sedang dipakai, dan ada laporan masalah", rented],
  ["Agus", wifi("japan", "savvy", 6, 4), booth, "pengembaliannya di perjalanan", async (code) => (await rented(code), call(`/orders/${code}/return-proof`, { receipt: "JNE-CONTOH-02" }))],
  ["Maya", wifi("singapore", "plus", 7, 4), booth, "modemnya kembali, menunggu diperiksa", returned],
  ["Joko", wifi("south-korea", "savvy", 5, 5), booth, "kabelnya hilang, sisa deposit siap ditransfer", async (code) => (await returned(code), act(code, "inspect", { charge: 50_000, note: "Kabel hilang" }))],
  ["Lina", fixed("japan", "esim", 7), { method: "email" }, "eSIM, QR-nya terbit sendiri"],
  ["Tono", { ...fixed("singapore", "sim", 7), start: inDays(8) }, "courier", "SIM Card, sudah dikirim", async (code) => (await prepare(code), act(code, "ship", { receipt: "JNE-CONTOH-03" }))],
  ["Eko", wifi("japan", "savvy", 12, 5), booth, "dibatalkan setelah dibayar, uangnya siap ditransfer", (code) => call(`/orders/${code}/cancel`, {})],
  ["Nina", wifi("south-korea", "savvy", 10, 4), booth, "belum dibayar", null],
]

const started = Date.now()
let filled = 0
for (const [index, [first, selection, how, note, then]] of orders.entries()) {
  const name = `${first} Contoh`
  const whatsapp = `0812000000${String(index + 1).padStart(2, "0")}`
  const { quote } = await call("/quotes", selection)
  const { code, status, createdAt } = await call("/orders", {
    idempotencyKey: `pesanan-contoh-${first.toLowerCase()}`,
    selection,
    delivery: how === "courier" ? courier(name, whatsapp) : how,
    customer: { name, email: `${first.toLowerCase()}@contoh.test`, whatsapp },
    paymentMethod: "qris",
    refund: { bank: "BCA", number: "1234567890", owner: name },
    expectedTotal: quote.total,
  })
  if (status !== "awaiting_payment" || (then === null && createdAt < started)) continue
  if (then !== null) await call(`/sandbox/payments/${code}/pay`, {})
  await then?.(code)
  if (first === "Dewi") await call(`/orders/${code}/support`, { topic: "connection", text: "Modem menyala, tetapi HP saya tidak menemukan WiFi-nya sejak pagi." })
  filled++
  console.log(`${code}  ${name.padEnd(12)} ${note}`)
}
console.log(filled === 0 ? "Pesanan contohnya sudah ada." : `\n${filled} pesanan contoh terisi. Buka CMS dan masuk dengan ${staff}.`)
