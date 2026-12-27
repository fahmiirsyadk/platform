import { assert, describe, it } from "vitest"
import { menuFor } from "../src/features/menu.ts"
import { changeFrom, shortRupiah, totalsOf } from "../src/features/finance/numbers.ts"

const none = { count: 0, amount: 0 }

describe("angka keuangan", () => {
  it("penjualan bersih mengurangi nota kredit, dan dibandingkan dengan periode sebelumnya", () => {
    const days = [
      { date: "2026-12-25", orders: 2, invoiced: 400_000, credited: 0 },
      { date: "2026-12-26", orders: 1, invoiced: 100_000, credited: 200_000 },
    ]
    assert.deepStrictEqual(totalsOf({ days, before: { orders: 4, sales: 200_000 }, refundsReady: none, refundsWaiting: none, depositsHeld: none }), { sales: 300_000, orders: 3, salesChange: 50, ordersChange: -25 })
  })
  it("tanpa pembanding tidak ada persen", () => {
    assert.isUndefined(changeFrom(0, 100))
    assert.isUndefined(changeFrom(-5, 100))
  })
  it("angka sumbu pendek", () => assert.deepStrictEqual([0, 200_000, 1_250_000, -200_000].map((n) => shortRupiah(n).replace(/\s/g, " ")), ["Rp0", "Rp200 rb", "Rp1,3 jt", "-Rp200 rb"]))
})

describe("menu", () => {
  const seen = (role: Parameters<typeof menuFor>[0]) => menuFor(role).flatMap((group) => group.items.map((item) => item.href))
  it("tiap peran hanya melihat layarnya, admin melihat semuanya", () => {
    assert.deepStrictEqual(seen("finance"), ["/", "/pesanan", "/keuangan", "/pengembalian"])
    assert.deepStrictEqual(seen("operations"), ["/", "/operasional", "/pesanan", "/modem", "/bantuan", "/pengembalian"])
    const catalog = ["/katalog/paket", "/katalog/produk", "/katalog/destinasi", "/katalog/promo", "/katalog/beranda", "/katalog/info"]
    assert.deepStrictEqual(seen("content"), ["/", "/pesanan", ...catalog])
    assert.deepStrictEqual(seen("admin"), ["/", "/operasional", "/pesanan", "/modem", "/bantuan", "/keuangan", "/pengembalian", ...catalog, "/staf", "/catatan", "/pesan"])
  })
})
