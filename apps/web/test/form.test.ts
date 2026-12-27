import { Address, Customer, RefundAccount } from "@rent/domain"
import { describe, expect, it } from "vitest"
import { safePath } from "../src/features/account/safe-path.ts"
import { problemsIn } from "../src/lib/form.ts"

describe("formulir", () => {
  it("memberi satu pesan untuk tiap isian yang salah, dan tidak ada untuk yang benar", () => {
    expect(problemsIn(Customer, { name: "", email: "rani@", whatsapp: "812 3456 7890" })).toEqual({
      name: "Isi nama lengkapnya",
      email: "Periksa lagi alamat emailnya",
      whatsapp: "Pakai nomor Indonesia, contoh 812 3456 7890",
    })
    expect(problemsIn(Customer, { name: "Rani Putri", email: "rani@example.com", whatsapp: "0812 3456 7890" })).toEqual({})
  })

  it("memakai aturan yang sama dengan server untuk rekening dan alamat", () => {
    expect(problemsIn(RefundAccount, { bank: "BCA", number: "1234", owner: "Rani" })).toEqual({ number: "Isi nomor rekening, minimal 6 angka" })
    expect(Object.keys(problemsIn(Address, { kind: "rumah", name: "Rani", phone: "0812 3456 7890", province: "Bali", city: "", district: "", village: "", postal: "8", street: "Jalan Melati No. 8", note: "" }))).toEqual(["city", "district", "village", "postal"])
  })
})

describe("alamat kembali setelah masuk", () => {
  it("hanya menerima halaman di situs ini sendiri", () => {
    expect(safePath("/ke/japan?produk=esim")).toBe("/ke/japan?produk=esim")
    for (const path of ["//jahat.test", "/\\jahat.test", "https://jahat.test", "javascript:alert(1)", "", null]) expect(safePath(path)).toBeNull()
  })
})
