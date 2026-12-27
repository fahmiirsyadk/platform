import { catalogEntries } from "@rent/domain"
import { describe, expect, it } from "vitest"
import { coverFor, searchDestinations } from "../src/index.ts"
import { seed, withEnglish } from "../src/seed/index.ts"
import "./setup.ts"

describe("katalog berbahasa Inggris", () => {
  it("setiap teks yang dilihat pengunjung punya terjemahannya", () => {
    const { regions, areas, booths, banners, questions, products, campaigns, shop } = seed
    for (const item of [...regions, ...areas]) expect(item.en?.name, item.id).toBeTruthy()
    for (const { id, en } of booths) expect(Object.keys(en ?? {}).toSorted(), id).toEqual(["hours", "name", "place"])
    for (const { id, en } of banners) expect(Object.keys(en ?? {}).toSorted(), id).toEqual(["action", "name", "script", "text", "title"])
    for (const { id, en } of questions) expect(Object.keys(en ?? {}).toSorted(), id).toEqual(["answer", "question"])
    for (const { kind, en } of products) expect(en?.pitch, kind).toBeTruthy()
    for (const { id, en } of campaigns) expect(Object.keys(en ?? {}).toSorted(), id).toEqual(["name", "text"])
    expect(Object.keys(shop.office.en ?? {}).toSorted()).toEqual(["hours", "name"])
  })

  it("angka di cakupannya sama di kedua bahasa", () => {
    const numbers = (text: string | undefined) => (text ?? "").match(/\d+/g) ?? []
    for (const { id, name, en } of seed.areas) expect(numbers(en?.name), id).toEqual(numbers(name))
  })

  it("tujuan bisa dicari dan dicakup dengan nama Inggrisnya", () => {
    expect(searchDestinations("germany")[0]?.destination.slug).toBe("germany")
    expect(searchDestinations("jerman")[0]?.destination.slug).toBe("germany")
    expect(coverFor(["germany", "france"], "wifi")?.en?.name).toBeTruthy()
  })

  it("mengisi katalog lama hanya di teks yang belum diubah staf", () => {
    const fresh = { name: "Jerman", place: { city: "Singapura", en: { city: "Singapore" } }, en: { name: "Germany" } }
    expect(withEnglish({ name: "Jerman", popular: 3, place: { city: "Singapura" } }, fresh)).toEqual({ name: "Jerman", popular: 3, place: { city: "Singapura", en: { city: "Singapore" } }, en: { name: "Germany" } })
    expect(withEnglish({ name: "Jerman Raya", place: { city: "Berlin" } }, fresh)).toEqual({ name: "Jerman Raya", place: { city: "Berlin" } })
    expect(withEnglish({ name: "Jerman", en: { name: "Deutschland" } }, fresh)).toEqual({ name: "Jerman", en: { name: "Deutschland" } })
    for (const { item } of catalogEntries(seed)) expect(withEnglish({ ...item.body }, { ...item.body })).toEqual(item.body)
  })
})
