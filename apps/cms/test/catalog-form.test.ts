import { seed } from "@rent/catalog/seed"
import { type CatalogItem, catalogEntries } from "@rent/domain"
import { describe, expect, it } from "vitest"
import { type Values, bodyOf, cutOf, fieldsFor, focusFor, fullWidth, problemsOf, valuesOf } from "../src/features/catalog/form.ts"

const entries = catalogEntries(seed)
const leads: Values = {}

const open = ({ kind, body }: CatalogItem) => {
  const plan = kind === "plan" ? { "plan.kind": body.plan.kind, at: body.at ?? "", "plan.area": body.plan.area ?? "", "plan.data": body.plan.kind === "wifi" ? "" : body.plan.data } : leads
  return fieldsFor(kind, seed, plan)
}

describe("formulir katalog", () => {
  it("membuka lalu menyimpan tanpa mengubah apa pun menghasilkan isi yang sama", () => {
    for (const { item } of entries) {
      const fields = open(item)
      const values = valuesOf(fields, item.body)
      const body = bodyOf(item.kind, fields, values, item.body)
      expect(body).toEqual(item.body)
      expect(problemsOf(item.kind, fields.filter(({ fixed }) => !fixed), values, body)).toEqual({})
    }
  })

  it("paket baru mendapat kodenya sendiri dari isinya", () => {
    const values = { "plan.kind": "esim", at: "japan", "plan.area": "", "plan.tier": "max", "plan.data": "daily", "plan.gb": "0,5", "plan.days": "9", "plan.price": "99000" }
    const fields = fieldsFor("plan", seed, values)
    const body = bodyOf("plan", fields, values, undefined)
    expect(problemsOf("plan", fields, values, body)).toEqual({})
    expect(body).toEqual({ at: "japan", plan: { id: "esim-japan-max-daily-0.5gb-9d", kind: "esim", tier: "max", data: "daily", gb: 0.5, days: 9, price: 99_000 } })
  })

  it("yang salah disebut di isiannya", () => {
    const problems = (kind: CatalogItem["kind"], values: Values) => {
      const fields = fieldsFor(kind, seed, values)
      return problemsOf(kind, fields, values, bodyOf(kind, fields, values, undefined))
    }
    expect(problems("plan", {})).toEqual({ "plan.kind": "Pilih satu" })
    expect(problems("plan", { "plan.kind": "wifi", at: "japan", "plan.tier": "plus", "plan.pricePerDay": "", "plan.deposit": "5", "plan.maxDevices": "lima" })).toEqual({ "plan.pricePerDay": "Belum diisi", "plan.maxDevices": "Tulis angkanya saja" })
    expect(problems("region", { id: "Asia Timur", name: "Asia" })).toEqual({ id: "Huruf kecil, angka, dan tanda hubung saja" })
    expect(problems("coupon", { code: "lebaran", percent: "120" })).toEqual({ code: "Kodenya 3 sampai 20 huruf besar atau angka", percent: "Potongannya 1 sampai 100 persen" })
    expect(problems("destination", { slug: "sri-lanka", name: "Sri Lanka", code: "lk", region: "asia-selatan", products: ["esim"] })).toEqual({ code: "Kode negaranya dua huruf besar, contoh JP" })
  })

  it("papannya tidak pernah berlubang", () => {
    for (const { item } of entries.filter(({ position }) => position < 3)) {
      const fields = open(item).filter(({ type }) => type !== "point")
      const full = fullWidth(fields)
      let column = 0
      for (const { path } of fields) {
        if (full.has(path)) expect(column, path).toBe(0)
        else column = 1 - column
      }
      expect(column).toBe(0)
    }
  })

  it("foto berpusat selalu selebar formulir, dan mengganti foto membuang potongan milik foto lama", () => {
    const item = entries.find(({ item }) => item.kind === "product" && item.body.kind === "sim")!.item
    const fields = open(item)
    const full = fullWidth(fields.filter(({ fixed }) => !fixed))
    expect(full.has("pitch")).toBe(false)
    expect(full.has("menu.src")).toBe(true)
    expect(cutOf("product", "home.src", "/kampanye/jalan.webp", item.body)).toEqual({ contain: true, zoom: 1 })
    expect(cutOf("product", "home.src", "/api/media/baru.webp", item.body)).toEqual({})
    const menu = fields.find(({ path }) => path === "menu.src")!
    expect(focusFor(menu, "/kampanye/meja.webp", item.body)).toBe("50% 48%")
    expect(focusFor(menu, "/api/media/baru.webp", item.body)).toBe("50% 50%")
    const body = bodyOf("product", fields, { ...valuesOf(fields, item.body), "menu.src": "/api/media/baru.webp" }, item.body)
    expect(body).toMatchObject({ menu: { src: "/api/media/baru.webp", focus: "50% 48%" }, home: { cutout: true } })
    expect(body).not.toHaveProperty("menu.faces")
  })

  it("acara yang selesai sebelum mulai ditolak di isiannya", () => {
    const item = entries.find(({ item }) => item.kind === "campaign")!.item
    const fields = open(item)
    const values = { ...valuesOf(fields, item.body), until: "2026-12-01" }
    expect(problemsOf("campaign", fields, values, bodyOf("campaign", fields, values, item.body))).toEqual({ until: "Harus sama atau setelah hari mulainya" })
  })

  it("tujuan tanpa kota acuan tidak menyimpan kota kosong", () => {
    const values = { slug: "sri-lanka", name: "Sri Lanka", code: "LK", region: "asia-selatan", products: ["esim"], alias: "Colombo, Ceylon" }
    const fields = fieldsFor("destination", seed, values)
    expect(bodyOf("destination", fields, values, undefined)).toEqual({ slug: "sri-lanka", name: "Sri Lanka", code: "LK", region: "asia-selatan", products: ["esim"], alias: ["Colombo", "Ceylon"] })
  })
})
