import { describe, expect, it } from "vitest"
import { type Job, movesOf, workFor } from "../src/index.ts"

const ordered = "2026-12-26"
const wifi: Job = { kind: "wifi", status: "paid", method: "booth", start: "2027-01-10", end: "2027-01-14", ordered }
const job = (change: Partial<Job>): Job => ({ ...wifi, ...change })

describe("workFor: pekerjaan dan tenggat", () => {
  it("paid, ambil di booth: disiapkan dua hari sebelum berangkat", () => {
    expect(workFor(wifi)).toEqual({ work: "prepare", due: "2027-01-08" })
  })

  it("paid, kurir: disiapkan tujuh hari sebelum berangkat", () => {
    expect(workFor(job({ method: "courier" }))).toEqual({ work: "prepare", due: "2027-01-03" })
  })

  it("paid, booth dengan tanggal ambil pilihan pelanggan: tenggat ikut tanggal itu", () => {
    expect(workFor(job({ pickup: "2027-01-09" }))).toEqual({ work: "prepare", due: "2027-01-09" })
  })

  it("paid, kurir: tanggal ambil pilihan tidak dipakai, karena kurir mengikuti aturan tujuh hari", () => {
    expect(workFor(job({ method: "courier", pickup: "2027-01-09" }))).toEqual({ work: "prepare", due: "2027-01-03" })
  })

  it("pesanan mendadak: tenggat tidak pernah sebelum hari pesan", () => {
    expect(workFor(job({ start: "2026-12-28" }))).toEqual({ work: "prepare", due: ordered })
    expect(workFor(job({ method: "courier", start: "2026-12-27" }))).toEqual({ work: "prepare", due: ordered })
    expect(workFor(job({ pickup: "2026-12-20" }))).toEqual({ work: "prepare", due: ordered })
  })

  it("paid tanpa tanggal berangkat: tenggatnya hari pesan", () => {
    expect(workFor(job({ start: undefined, end: undefined }))).toEqual({ work: "prepare", due: ordered })
  })

  it("preparing: harus diserahkan pada hari keluar gudang yang sama", () => {
    expect(workFor(job({ status: "preparing" }))).toEqual({ work: "hand_over", due: "2027-01-08" })
    expect(workFor(job({ status: "preparing", method: "courier" }))).toEqual({ work: "hand_over", due: "2027-01-03" })
  })

  it("ready_for_pickup: tenggat tanggal ambil, lalu tanggal berangkat kalau tidak ada", () => {
    expect(workFor(job({ status: "ready_for_pickup", pickup: "2027-01-09" }))).toEqual({ work: "hand_over", due: "2027-01-09" })
    expect(workFor(job({ status: "ready_for_pickup" }))).toEqual({ work: "hand_over", due: "2027-01-10" })
  })

  it("shipped: kiriman harus sampai sehari sebelum berangkat", () => {
    expect(workFor(job({ status: "shipped", method: "courier" }))).toEqual({ work: "hand_over", due: "2027-01-09" })
    expect(workFor(job({ status: "shipped", method: "courier", start: undefined, end: undefined }))).toEqual({ work: "hand_over", due: ordered })
  })

  it("with_customer, active, dan return_due: tidak ada pekerjaan staf", () => {
    for (const status of ["with_customer", "active", "return_due"] as const) expect(workFor(job({ status }))).toBeNull()
  })

  it("return_in_transit: diterima pada batas kembali (akhir sewa + 2 hari)", () => {
    expect(workFor(job({ status: "return_in_transit" }))).toEqual({ work: "receive", due: "2027-01-16" })
  })

  it("overdue: dikejar pada batas kembali, tidak ada hari keluar atau kembali lagi", () => {
    expect(workFor(job({ status: "overdue" }))).toEqual({ work: "chase", due: "2027-01-16" })
  })

  it("received dan damaged_or_lost: diperiksa tiga hari sesudah batas kembali", () => {
    expect(workFor(job({ status: "received" }))).toEqual({ work: "inspect", due: "2027-01-19" })
    expect(workFor(job({ status: "damaged_or_lost" }))).toEqual({ work: "inspect", due: "2027-01-19" })
  })

  it("status yang menunggu pelanggan, sistem, atau sudah selesai: null", () => {
    for (const status of ["awaiting_payment", "expired", "cancelled", "issued", "closed"] as const) expect(workFor(job({ status }))).toBeNull()
  })

  it("eSIM: hanya penerbitan ulang yang punya pekerjaan", () => {
    const esim = job({ kind: "esim", method: "email", start: undefined, end: undefined })
    expect(workFor({ ...esim, status: "issue_failed" })).toEqual({ work: "esim", due: ordered })
    expect(workFor({ ...esim, status: "paid" })).toBeNull()
    expect(workFor({ ...esim, status: "issued" })).toBeNull()
  })

  it("SIM Card: disiapkan dan diserahkan, tetapi tidak pernah diminta kembali", () => {
    const sim = job({ kind: "sim" })
    expect(workFor(sim)).toEqual({ work: "prepare", due: "2027-01-08" })
    expect(workFor({ ...sim, method: "courier", status: "shipped" })).toEqual({ work: "hand_over", due: "2027-01-09" })
    for (const status of ["return_in_transit", "overdue", "received", "damaged_or_lost"] as const) expect(workFor({ ...sim, status })).toBeNull()
  })
})

describe("movesOf: hari modem keluar dan kembali", () => {
  it("paid: keluar pada hari pekerjaan, kembali pada batas kembali", () => {
    expect(movesOf(wifi)).toEqual({ out: "2027-01-08", back: "2027-01-16" })
    expect(movesOf(job({ method: "courier" }))).toEqual({ out: "2027-01-03", back: "2027-01-16" })
  })

  it("paid mendadak: keluarnya tidak sebelum hari pesan", () => {
    expect(movesOf(job({ start: "2026-12-27", method: "courier" }))).toEqual({ out: ordered, back: "2027-01-16" })
  })

  it("pesanan tanpa tanggal kembali tidak punya hari keluar atau kembali", () => {
    expect(movesOf(job({ end: undefined }))).toEqual({})
  })

  it("shipped dan with_customer: sudah keluar, hanya hari kembali", () => {
    expect(movesOf(job({ status: "shipped", method: "courier" }))).toEqual({ back: "2027-01-16" })
    expect(movesOf(job({ status: "with_customer" }))).toEqual({ back: "2027-01-16" })
  })

  it("return_in_transit: hanya hari kembali", () => {
    expect(movesOf(job({ status: "return_in_transit" }))).toEqual({ back: "2027-01-16" })
  })

  it("overdue tidak punya hari kembali, karena tidak ada yang tahu kapan modemnya pulang", () => {
    expect(movesOf(job({ status: "overdue" }))).toEqual({})
  })

  it("received dan status selesai: tidak ada yang keluar atau kembali", () => {
    expect(movesOf(job({ status: "received" }))).toEqual({})
    expect(movesOf(job({ status: "closed" }))).toEqual({})
    expect(movesOf(job({ status: "awaiting_payment" }))).toEqual({})
  })

  it("eSIM dan SIM Card tidak memakai modem", () => {
    expect(movesOf(job({ kind: "esim", status: "paid" }))).toEqual({})
    expect(movesOf(job({ kind: "sim", status: "paid" }))).toEqual({})
    expect(movesOf(job({ kind: "sim", status: "with_customer" }))).toEqual({})
  })
})
