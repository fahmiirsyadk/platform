import { type DeliveryMethod, type OrderStatus, type ProductKind, canTransition, workFor } from "@rent/domain"
import { describe, expect, it } from "vitest"
import { commandsFor, payloadFor } from "../src/lib/actions.ts"
import { allStatuses } from "../src/lib/labels.ts"

const kinds: ReadonlyArray<ProductKind> = ["wifi", "esim", "sim"]
const deliveries: ReadonlyArray<DeliveryMethod> = ["courier", "booth", "office", "email"]

describe("commandsFor", () => {
  it("setiap perintah yang ditawarkan sah menurut canTransition", () => {
    for (const kind of kinds)
      for (const status of allStatuses)
        for (const delivery of deliveries)
          for (const command of commandsFor({ kind, status, delivery }))
            for (const to of command.to) expect({ kind, status, command: command.action, to, ok: canTransition(kind, status, to) }).toMatchObject({ ok: true })
  })

  it("setiap pekerjaan di antrean operasional punya perintah untuk menyelesaikannya", () => {
    for (const kind of kinds)
      for (const status of allStatuses)
        for (const method of deliveries)
          if (workFor({ kind, status, method, start: "2027-01-10", end: "2027-01-14", ordered: "2026-12-26" })) expect({ kind, status, commands: commandsFor({ kind, status, delivery: method }).length }).not.toMatchObject({ commands: 0 })
  })

  it("kurir memakai tanda dikirim, selain kurir memakai siap diambil", () => {
    const at = (status: OrderStatus, delivery: DeliveryMethod) => commandsFor({ kind: "wifi", status, delivery }).map((c) => c.action)
    expect(at("preparing", "courier")).toEqual(["ship", "cancel"])
    expect(at("preparing", "booth")).toEqual(["ready", "cancel"])
  })

  it("serah terima wifi ke pelanggan, SIM Card langsung selesai", () => {
    expect(commandsFor({ kind: "wifi", status: "shipped", delivery: "courier" })[0]?.to).toEqual(["with_customer"])
    expect(commandsFor({ kind: "sim", status: "shipped", delivery: "courier" })[0]?.to).toEqual(["closed"])
  })

  it("eSIM yang sudah dibayar tidak punya perintah, dan yang gagal bisa diterbitkan ulang atau dibatalkan", () => {
    expect(commandsFor({ kind: "esim", status: "paid", delivery: "email" })).toEqual([])
    expect(commandsFor({ kind: "esim", status: "issue_failed", delivery: "email" }).map((c) => c.action)).toEqual(["issue_esim", "cancel"])
  })

  it("perintah yang tidak bisa diurungkan menyebut akibatnya", () => {
    const cancel = commandsFor({ kind: "wifi", status: "paid", delivery: "courier" }).find((c) => c.action === "cancel")
    const reject = commandsFor({ kind: "wifi", status: "return_in_transit", delivery: "courier" }).find((c) => c.action === "reject_return")
    expect(cancel?.irreversible).toBeTruthy()
    expect(reject?.irreversible).toBeTruthy()
  })
})

describe("payloadFor", () => {
  const input = { receipt: " JP123 ", charge: 150_000, note: " lecet di sisi " }
  it("membawa isian hanya untuk perintah yang memintanya", () => {
    expect(payloadFor("ship", input)).toEqual({ action: "ship", receipt: "JP123" })
    expect(payloadFor("inspect", input)).toEqual({ action: "inspect", charge: 150_000, note: "lecet di sisi" })
    expect(payloadFor("receive", input)).toEqual({ action: "receive" })
  })
})
