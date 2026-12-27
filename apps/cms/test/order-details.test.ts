import type { Order } from "@rent/domain"
import { rupiah } from "@rent/ui"
import type { Detail } from "@rent/ui/dashboard"
import { assert, describe, it } from "vitest"
import { dataOf, deliveryText, historyOf, invoiceNoteOf, moneyOf, refundsOf } from "../src/features/orders/details.ts"

const labelsOf = (rows: ReadonlyArray<Detail>) => rows.map((row) => row.label)
const rowOf = (rows: ReadonlyArray<Detail>, label: string) => rows.find((row) => row.label === label)?.value

const NOW = Date.parse("2026-12-26T03:00:00Z")

const wifi = (change: Partial<Order> = {}): Order => {
  const start = "2027-01-10"
  return {
    code: "RR-UJI00000001",
    selection: { destination: "japan", planId: "wifi-japan-savvy", quantity: 2, start, end: "2027-01-14" },
    plan: { id: "wifi-japan-savvy", kind: "wifi", tier: "savvy", pricePerDay: 40_000, deposit: 500_000, maxDevices: 5 },
    delivery: { method: "booth", boothId: "cgk-t3", date: start, time: "10:00" },
    customer: { name: "Rani Putri", email: "rani.putri@contoh.example", whatsapp: "6281234567890" },
    paymentMethod: "qris",
    quote: {
      lines: [
        { code: "rental", amount: 400_000 },
        { code: "delivery", amount: 0 },
        { code: "deposit", amount: 1_000_000 },
      ],
      charge: 400_000,
      deposit: 1_000_000,
      total: 1_400_000,
      days: 5,
    },
    status: "with_customer",
    events: [
      { status: "awaiting_payment", at: NOW },
      { status: "paid", at: NOW + 60_000 },
      { status: "ready_for_pickup", at: NOW + 120_000 },
      { status: "with_customer", at: NOW + 180_000 },
    ],
    createdAt: NOW,
    payBefore: NOW + 3_600_000,
    payLink: null,
    payCode: null,
    refunds: [],
    deposit: { state: "held", amount: 1_000_000, fee: 0, charge: 0 },
    invoice: "INV/2026/12/0001",
    shipment: null,
    esims: [],
    ...change,
  }
}

const courier = (): Order => {
  const base = wifi()
  return {
    ...base,
    code: "RR-UJI00000002",
    delivery: {
      method: "courier",
      address: {
        kind: "rumah",
        name: "Rani Putri",
        phone: "081234567890",
        province: "DKI Jakarta",
        city: "Jakarta Selatan",
        district: "Kebayoran Baru",
        village: "Gandaria Utara",
        postal: "12140",
        street: "Jalan Contoh Nomor 12 dengan nama jalan yang sangat panjang sekali",
        note: "Pagar hitam",
      },
    },
    shipment: "JX1234567890",
  }
}

const esim = (): Order => ({
  ...wifi(),
  code: "RR-UJI00000003",
  plan: { id: "esim-japan-max", kind: "esim", tier: "max", data: "fixed", gb: 5, days: 7, price: 150_000 },
  delivery: { method: "email" },
  quote: { lines: [{ code: "plan", amount: 150_000 }], charge: 150_000, deposit: 0, total: 150_000, days: 7 },
  status: "issued",
  deposit: null,
  invoice: null,
  esims: ["LPA:1$smdp.contoh.example$KODE-UJI-0001"],
})

describe("riwayat", () => {
  it("terbaru di atas, dan array events tidak berubah", () => {
    const order = wifi()
    const before = JSON.stringify(order.events)
    const rows = historyOf(order)
    assert.deepStrictEqual(
      rows.map((row) => row.title),
      ["Di pelanggan", "Siap diambil", "Sudah dibayar", "Menunggu bayar"],
    )
    assert.deepStrictEqual(
      rows.map((row) => row.id),
      ["event-3", "event-2", "event-1", "event-0"],
    )
    assert.strictEqual(JSON.stringify(order.events), before)
  })
  it("yang berwarna hanya keadaan sekarang dan yang pernah gagal", () => {
    assert.deepStrictEqual(historyOf(wifi()).map((row) => row.tone), ["info", "neutral", "neutral", "neutral"])
    const late = wifi({ events: [{ status: "return_due", at: NOW }, { status: "overdue", at: NOW }, { status: "received", at: NOW }, { status: "closed", at: NOW }] })
    assert.deepStrictEqual(historyOf(late).map((row) => row.tone), ["neutral", "neutral", "failed", "neutral"])
  })
})

describe("uang", () => {
  it("rincian quote lalu baris total", () => {
    const rows = moneyOf(wifi())
    assert.deepStrictEqual(labelsOf(rows), ["Sewa", "Pengiriman", "Deposit", "Total"])
    assert.strictEqual(rowOf(rows, "Sewa"), rupiah(400_000))
    assert.strictEqual(rows.at(-1)?.total, true)
    assert.strictEqual(rowOf(rows, "Total"), rupiah(1_400_000))
  })
  it("catatan invoice hanya kalau invoicenya ada", () => {
    assert.strictEqual(invoiceNoteOf(wifi()), "Invoice INV/2026/12/0001")
    assert.isUndefined(invoiceNoteOf(wifi({ invoice: null })))
  })
})

describe("pengembalian uang", () => {
  it("deposit dengan ganti rugi dan denda telat", () => {
    const rows = refundsOf(wifi({ deposit: { state: "refunding", amount: 1_000_000, fee: 50_000, charge: 200_000 } }))
    assert.isNotNull(rows)
    assert.deepStrictEqual(labelsOf(rows ?? []), ["Rekening", "Deposit"])
    assert.strictEqual(rowOf(rows ?? [], "Rekening"), "Belum diisi pelanggan")
    assert.strictEqual(rowOf(rows ?? [], "Deposit"), `${rupiah(1_000_000)}, Sedang dikembalikan, ganti rugi ${rupiah(200_000)}, denda telat ${rupiah(50_000)}`)
  })
  it("rekening dan pengembalian ikut tampil", () => {
    const rows = refundsOf(
      wifi({
        deposit: null,
        refund: { bank: "BCA", number: "1234567890", owner: "Rani Putri" },
        refunds: [{ id: "r1", cause: "late_payment", amount: 75_000, state: "ready", createdAt: NOW, sentAt: null }],
      }),
    )
    assert.deepStrictEqual(labelsOf(rows ?? []), ["Rekening", "Bayar terlambat"])
    assert.strictEqual(rowOf(rows ?? [], "Rekening"), "BCA 1234567890, Rani Putri")
    assert.strictEqual(rowOf(rows ?? [], "Bayar terlambat"), `${rupiah(75_000)}, Menunggu transfer`)
  })
  it("eSIM tanpa rekening, deposit, dan pengembalian tidak punya panel", () => {
    assert.isNull(refundsOf(esim()))
  })
  it("pesanan lain tanpa apa-apa tetap menampilkan rekening yang belum diisi", () => {
    const rows = refundsOf(wifi({ deposit: null }))
    assert.deepStrictEqual(labelsOf(rows ?? []), ["Rekening"])
  })
})

describe("data pesanan", () => {
  it("pesanan booth: tanggal dan tempat ambil, email dan WhatsApp", () => {
    const rows = dataOf(wifi())
    assert.deepStrictEqual(labelsOf(rows), ["Pelanggan", "Email", "WhatsApp", "Tujuan", "Tanggal", "Jumlah modem", "Pengiriman"])
    assert.strictEqual(rowOf(rows, "Jumlah modem"), "2")
    assert.match(String(rowOf(rows, "Pengiriman")), /^Ambil di .+, .+ pukul 10\.00$/)
    assert.strictEqual(rowOf(rows, "Email"), "rani.putri@contoh.example")
  })
  it("pesanan kurir: alamat lengkap dengan catatan, resi kirim", () => {
    const rows = dataOf(courier())
    assert.isTrue(deliveryText(courier()).endsWith(". Catatan: Pagar hitam"))
    assert.include(String(rowOf(rows, "Pengiriman")), "Jalan Contoh Nomor 12")
    assert.include(String(rowOf(rows, "Pengiriman")), "Kebayoran Baru")
    assert.strictEqual(rowOf(rows, "Resi kirim"), "JX1234567890")
  })
  it("eSIM: jumlah paket, pengiriman lewat email, dan kode eSIM", () => {
    const rows = dataOf(esim())
    assert.deepStrictEqual(labelsOf(rows), ["Pelanggan", "Email", "WhatsApp", "Tujuan", "Tanggal", "Jumlah paket", "Pengiriman", "Kode eSIM"])
    assert.strictEqual(rowOf(rows, "Jumlah paket"), "2")
    assert.strictEqual(rowOf(rows, "Pengiriman"), "Lewat email")
    assert.strictEqual(rowOf(rows, "Kode eSIM"), "LPA:1$smdp.contoh.example$KODE-UJI-0001")
  })
  it("beberapa eSIM: setiap kode punya barisnya sendiri", () => {
    const rows = dataOf({ ...esim(), esims: ["KODE-A", "KODE-B"] })
    assert.deepStrictEqual(labelsOf(rows).slice(-2), ["Kode eSIM 1", "Kode eSIM 2"])
    assert.strictEqual(rowOf(rows, "Kode eSIM 2"), "KODE-B")
  })
})
