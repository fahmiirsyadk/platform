import { seed } from "@rent/catalog/seed"
import { type AuditAction, type AuditEntry, type PendingMessage, catalogEntries } from "@rent/domain"
import { rupiah } from "@rent/ui"
import { assert, describe, it } from "vitest"
import { noteOf, orderOf, targetOf } from "../src/features/admin/audit.ts"
import { nameOf } from "../src/features/catalog/form.ts"
import { pendingState } from "../src/features/admin/pending.ts"

const entry = (action: AuditAction, target: string, detail: unknown = null): AuditEntry => ({ id: "1", at: 0, staff: "a@reroute.test", name: "A", action, target, detail })

describe("catatan staf", () => {
  it("perintah pesanan: kodenya menjadi tautan, isinya diringkas", () => {
    assert.strictEqual(orderOf(entry("ship", "RR-ABC")), "RR-ABC")
    assert.strictEqual(noteOf(entry("ship", "RR-ABC", { action: "ship", receipt: "JX1" })), "Resi JX1")
    assert.strictEqual(noteOf(entry("inspect", "RR-ABC", { charge: 50_000, note: " Retak " })), `Ganti rugi ${rupiah(50_000)}, Retak`)
    assert.strictEqual(noteOf(entry("inspect", "RR-ABC", { charge: 0, note: "Baik" })), "Baik")
    assert.strictEqual(noteOf(entry("cancel", "RR-ABC", { note: "" })), "")
  })
  it("transfer menyebut uang dan buktinya, kirim ulang menyebut pesannya", () => {
    assert.strictEqual(noteOf(entry("refund_sent", "RR-ABC", { id: "x", proof: "TRX-9", amount: 450_000 })), `${rupiah(450_000)}, bukti TRX-9`)
    assert.strictEqual(noteOf(entry("resend_message", "RR-ABC", { id: "x", template: "order_paid", channel: "email" })), "Pembayaran diterima, Email")
  })
  it("catatan transfer yang lama tidak menampilkan nomor database", () => {
    const old = entry("refund_sent", "5f0c0f5e-0000-4000-8000-000000000000", { proof: "TRX-9", amount: 450_000 })
    assert.isNull(orderOf(old))
    assert.strictEqual(targetOf(old), "")
  })
  it("isi katalog memakai namanya, bukan kuncinya", () => {
    const coupon = catalogEntries(seed).find(({ item }) => item.kind === "coupon")
    assert.ok(coupon)
    const saved = entry("save_catalog", "coupon/x", { ...coupon, active: false })
    assert.strictEqual(targetOf(saved), nameOf(coupon.item))
    assert.strictEqual(noteOf(saved), "Kupon, tidak dijual")
    assert.strictEqual(targetOf(entry("save_catalog", "coupon/x", { item: { kind: "coupon" } })), "coupon/x")
  })
  it("perubahan staf menyebut nama dan peran lamanya", () => {
    const saved = entry("save_staff", "b@reroute.test", { name: "Budi", role: "finance", before: "operations" })
    assert.strictEqual(targetOf(saved), "Budi")
    assert.strictEqual(noteOf(saved), "Operasional menjadi Keuangan")
    assert.strictEqual(noteOf(entry("save_staff", "b@reroute.test", { name: "Budi", role: "finance", before: "finance" })), "Keuangan")
  })
  it("rincian yang tidak dikenal tidak merusak layarnya", () => {
    for (const detail of [null, undefined, "teks", 7, [], { state: "terbang", role: "raja", amount: "banyak", note: 3 }])
      for (const action of ["set_unit", "save_staff", "save_catalog", "resend_message", "refund_sent", "inspect", "ship", "cancel"] as const) assert.isString(noteOf(entry(action, "x", detail)))
    assert.strictEqual(noteOf(entry("set_unit", "S-001", { state: "repair" })), "Perbaikan")
  })
})

describe("pesan yang belum selesai", () => {
  const message = (change: Partial<PendingMessage>): PendingMessage => ({ id: "1", orderCode: "RR-ABC", template: "review", channel: "email", state: "queued", attempts: 0, sendAfter: 100, ...change })
  it("membedakan yang gagal, dicoba lagi, terjadwal, dan antre", () => {
    const text = (change: Partial<PendingMessage>, now = 50) => pendingState(message(change), now).text
    assert.strictEqual(text({ state: "failed", attempts: 8 }), "Gagal")
    assert.strictEqual(text({ state: "sending", attempts: 1 }), "Sedang dikirim")
    assert.strictEqual(text({ attempts: 2 }), "Dicoba lagi")
    assert.strictEqual(text({}), "Terjadwal")
    assert.strictEqual(text({}, 200), "Antre")
  })
})
