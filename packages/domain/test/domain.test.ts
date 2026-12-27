import * as fc from "fast-check"
import { describe, expect, it } from "vitest"
import {
  type OrderStatus,
  type ProductKind,
  type WifiPlan,
  addWorkingDays,
  canTransition,
  dateProblem,
  deliveryOptions,
  depositRefund,
  happyPath,
  typedOrderCode,
  lateFee,
  likelyTopic,
  nextStatuses,
  priceOf,
  quoteFor,
  rentalDays,
  supportTopics,
} from "../src/index.ts"

const savvy: WifiPlan = {
  id: "wifi-japan-savvy",
  kind: "wifi",
  tier: "savvy",
  pricePerDay: 40_000,
  deposit: 500_000,
  maxDevices: 5,
}

describe("harga", () => {
  it("menghitung sewa inklusif dan memisahkan deposit dari biaya", () => {
    const price = priceOf({ plan: savvy, quantity: 2, start: "2027-01-01", end: "2027-01-05", deliveryFee: 0 })
    expect(price.days).toBe(5)
    expect(price.charge).toBe(400_000)
    expect(price.deposit).toBe(1_000_000)
    expect(price.total).toBe(1_400_000)
  })

  it("voucher tidak pernah memotong deposit dan berhenti di batasnya", () => {
    const voucher = { code: "X", percent: 10, maxDiscount: 50_000 }
    const price = priceOf({ plan: savvy, quantity: 5, start: "2027-01-01", end: "2027-01-10", deliveryFee: 0, vouchers: [voucher] })
    expect(price.charge).toBe(2_000_000 - 50_000)
    expect(price.deposit).toBe(2_500_000)
  })

  it("beberapa kupon dijumlahkan dari harga awal, dan tidak pernah melebihi harganya", () => {
    const ten = { code: "A", percent: 10, maxDiscount: 50_000 }
    const five = { code: "B", percent: 5, maxDiscount: 10_000 }
    const of = (vouchers: ReadonlyArray<typeof ten>) => priceOf({ plan: savvy, quantity: 1, start: "2027-01-01", end: "2027-01-05", deliveryFee: 0, vouchers })
    expect(of([ten, five]).charge).toBe(200_000 - 20_000 - 10_000)
    expect(of([five, ten]).charge).toBe(of([ten, five]).charge)
    expect(of([{ code: "C", percent: 80, maxDiscount: 9_000_000 }, { code: "D", percent: 80, maxDiscount: 9_000_000 }]).charge).toBe(0)
  })

  it("kartu kredit membebaskan deposit, cara bayar lain tidak", () => {
    const listed = priceOf({ plan: savvy, quantity: 1, start: "2027-01-01", end: "2027-01-05", deliveryFee: 0 })
    expect(quoteFor("card", listed)).toMatchObject({ charge: 200_000, deposit: 0, total: 200_000 })
    expect(quoteFor("debit", listed)).toEqual(listed)
  })

  it("jumlah baris selalu sama dengan total", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 0, max: 28 }), fc.integer({ min: 0, max: 100 }), (quantity, extra, percent) => {
        const end = `2027-01-${String(1 + extra).padStart(2, "0")}`
        const price = priceOf({
          plan: savvy, quantity, start: "2027-01-01", end, deliveryFee: 0,
          vouchers: [{ code: "X", percent, maxDiscount: 50_000 }, { code: "Y", percent, maxDiscount: 9_000_000 }],
        })
        expect(price.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(price.total)
        expect(price.charge).toBeGreaterThanOrEqual(0)
      }),
    )
  })
})

describe("denda", () => {
  it("baru berjalan setelah tenggat 2 hari", () => {
    expect(lateFee("2027-01-05", "2027-01-07")).toBe(0)
    expect(lateFee("2027-01-05", "2027-01-08")).toBe(50_000)
    expect(lateFee("2027-01-05", "2027-01-10")).toBe(150_000)
  })

  it("deposit kembali tidak pernah negatif", () => {
    expect(depositRefund(500_000, 900_000)).toBe(0)
  })
})

describe("tanggal", () => {
  it("menolak pesanan terlalu mepet, terlalu pendek, atau tanpa tanggal", () => {
    const today = "2026-12-25"
    expect(dateProblem("wifi", today, undefined, undefined)).toBe("missing")
    expect(dateProblem("wifi", today, "2026-12-27", "2027-01-05")).toBe("too_soon")
    expect(dateProblem("wifi", today, "2026-12-28", "2026-12-29")).toBe("too_short")
    expect(dateProblem("wifi", today, "2026-12-28", "2026-12-30")).toBeUndefined()
    expect(dateProblem("esim", today, undefined, undefined)).toBeUndefined()
  })

  it("melewati akhir pekan saat menghitung hari kerja", () => {
    expect(addWorkingDays("2026-12-25", 4)).toBe("2026-12-31")
    expect(rentalDays("2026-12-28", "2026-12-30")).toBe(3)
  })

  it("menyembunyikan kurir kalau kiriman tidak sempat sampai", () => {
    expect(deliveryOptions("wifi", "2026-12-25", "2026-12-31", 4)).not.toContain("courier")
    expect(deliveryOptions("wifi", "2026-12-25", "2027-01-01", 4)).toContain("courier")
  })
})

describe("siklus pesanan", () => {
  const kinds: ReadonlyArray<ProductKind> = ["wifi", "esim", "sim"]

  it("jalur normal hanya memakai transisi yang sah", () => {
    for (const kind of kinds)
      for (const method of ["courier", "booth"] as const) {
        const path = happyPath(kind, method)
        for (let i = 1; i < path.length; i++) {
          expect(canTransition(kind, path[i - 1]!, path[i]!), `${kind} ${path[i - 1]} -> ${path[i]}`).toBe(true)
        }
      }
  })

  it("tidak ada pesanan yang bisa berjalan tanpa melewati paid", () => {
    fc.assert(
      fc.property(fc.constantFrom(...kinds), fc.array(fc.nat(), { maxLength: 15 }), (kind, picks) => {
        const seen: Array<OrderStatus> = ["awaiting_payment"]
        for (const pick of picks) {
          const options = nextStatuses(kind, seen.at(-1)!)
          if (options.length === 0) break
          seen.push(options[pick % options.length]!)
        }
        const last = seen.at(-1)!
        if (last !== "awaiting_payment" && last !== "expired") expect(seen).toContain("paid")
        expect(canTransition(kind, "cancelled", "paid")).toBe(false)
        const once = seen.filter((status) => !["paid", "expired", "overdue", "return_in_transit"].includes(status))
        expect(new Set(once).size).toBe(once.length)
      }),
    )
  })
})

describe("laporan masalah", () => {
  it("menebak masalahnya dari status, dan tebakannya selalu ada di pilihan produknya", () => {
    expect(likelyTopic("wifi", "active")).toBe("connection")
    expect(likelyTopic("wifi", "shipped")).toBe("delivery")
    expect(likelyTopic("wifi", "overdue")).toBe("return")
    expect(likelyTopic("sim", "awaiting_payment")).toBe("money")
    for (const kind of ["wifi", "esim", "sim"] as const)
      for (const status of ["awaiting_payment", "paid", "shipped", "ready_for_pickup", "active", "return_due", "received", "issued", "closed", "cancelled"] as const)
        expect(supportTopics[kind]).toContain(likelyTopic(kind, status))
  })
})

describe("kode pesanan yang diketik", () => {
  it("menerima kode utuh, tanpa awalan, dan dengan spasi", () => {
    for (const typed of ["RR-7K2M9QX4TB", " rr-7k2m9qx4tb ", "7K2M9QX4TB", "7k2m 9qx4 tb", "RR7K2M9QX4TB", "RR - 7K2M9QX4TB"]) expect(typedOrderCode(typed), typed).toBe("7K2M9QX4TB")
  })
  it("diketik huruf demi huruf hasilnya sama", () => {
    const type = (text: string) => [...text].reduce((now, letter) => typedOrderCode(now + letter), "")
    expect(type("RR-7K2M9QX4TB")).toBe("7K2M9QX4TB")
    expect(type("RR7K2M9QX4TB")).toBe("7K2M9QX4TB")
    expect(type("RRK2M9QX4T")).toBe("RRK2M9QX4T")
  })
})
