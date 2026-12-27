import { Address, Customer, RefundAccount, SupportReport } from "@rent/domain"
import { createTranslator } from "next-intl"
import { describe, expect, it } from "vitest"
import { messages } from "../src/i18n/messages.ts"
import { problemInEnglish } from "../src/i18n/problems.ts"
import { problemsIn } from "../src/lib/form.ts"

type Tree = { readonly [key: string]: string | Tree }

const flat = (tree: Tree, path = ""): ReadonlyArray<readonly [string, string]> =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[path + key, value] as const] : flat(value, `${path}${key}.`)))

const id = new Map(flat(messages.id))
const en = new Map(flat(messages.en))

const slots = (text: string) => [...new Set([...text.matchAll(/(?<!\b(?:one|other) )\{\s*(\w+)\s*[,}]|<(\w+)>/g)].map(([, value, tag]) => value ?? `<${tag}>`))].toSorted()

const indonesian = /\b(yang|dan|untuk|dari|kamu|tidak|belum|sudah|hari|orang|atau|dengan|pesanan|harga|pilih|masuk)\b/i

describe("teks dua bahasa", () => {
  it("setiap teks ada di kedua bahasa", () => {
    expect([...en.keys()].toSorted()).toEqual([...id.keys()].toSorted())
  })

  it("isian di dalam kalimatnya sama", () => {
    for (const [key, text] of id) expect([key, slots(en.get(key) ?? "")]).toEqual([key, slots(text)])
  })

  it("teks Inggrisnya tidak menyisakan kata Indonesia", () => {
    const left = [...en].filter(([key, text]) => indonesian.test(text) && !key.startsWith("chrome.language."))
    expect(left).toEqual([])
  })

  it("setiap kalimat bisa disusun", () => {
    for (const language of ["id", "en"] as const) {
      const wrong: Array<string> = []
      const t = createTranslator({ locale: language, messages: messages[language], onError: ({ message }) => wrong.push(message) }) as unknown as { markup(key: string, values: object): string }
      for (const [key, text] of flat(messages[language])) {
        const values = Object.fromEntries(slots(text).map((slot) => (slot.startsWith("<") ? [slot.slice(1, -1), (inner: string) => inner] : [slot, 2])))
        t.markup(key, values)
      }
      expect(wrong).toEqual([])
    }
  })

  it("pesan salah dari aturan isian punya kalimat Inggrisnya", () => {
    const empty = { kind: "rumah", name: "", phone: "", province: "", city: "", district: "", village: "", postal: "", street: "", note: "", email: "", whatsapp: "", bank: "", number: "", owner: "", topic: "other", text: "" }
    const found = [Address, Customer, RefundAccount, SupportReport].flatMap((schema) => Object.values(problemsIn(schema, empty)))
    expect(found.length).toBeGreaterThan(12)
    for (const message of found) expect(problemInEnglish).toHaveProperty([String(message)])
  })
})
