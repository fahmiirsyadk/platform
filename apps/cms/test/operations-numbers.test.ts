import { type OperationsTask, type Work } from "@rent/domain"
import { formatDate } from "@rent/ui"
import { assert, describe, it } from "vitest"
import { barsOf, dueText, figuresOf, fleetRows, workLabel } from "../src/features/operations/numbers.ts"

const task = (work: Work, due: string) => ({ code: `RR-${work}-${due}`, work, due }) as unknown as OperationsTask
const today = "2026-12-31"

describe("pekerjaan", () => {
  it("setiap pekerjaan punya nama", () => {
    assert.deepStrictEqual(Object.values(workLabel), ["Siapkan", "Serahkan", "Terima kembali", "Periksa modem", "Tagih pengembalian", "Terbitkan eSIM"])
  })
  it("tenggat hari ini, besok, dan yang lewat", () => {
    assert.deepStrictEqual(dueText(today, today), { tone: "waiting", text: "Hari ini" })
    assert.deepStrictEqual(dueText(today, "2027-01-01"), { tone: "neutral", text: "Besok" })
    assert.deepStrictEqual(dueText(today, "2026-12-29"), { tone: "failed", text: "Lewat 2 hari" })
  })
  it("tenggat yang lewat tahun baru tetap terhitung", () => {
    assert.deepStrictEqual(dueText("2027-01-02", "2026-12-31"), { tone: "failed", text: "Lewat 2 hari" })
    assert.deepStrictEqual(dueText("2026-12-30", "2027-01-01"), { tone: "neutral", text: formatDate("2027-01-01", "short") })
  })
  it("tenggat yang jauh memakai tanggal pendek", () => {
    assert.deepStrictEqual(dueText(today, "2027-01-05"), { tone: "neutral", text: formatDate("2027-01-05", "short") })
  })
})

describe("angka operasional", () => {
  it("antrean kosong: nol dan catatan tenang", () => {
    const figures = figuresOf({ today, days: [], fleet: [], tasks: [] })
    assert.deepStrictEqual(
      figures.map((figure) => [figure.label, figure.value, figure.note]),
      [
        ["Perlu disiapkan", "0", "Belum ada yang mendesak"],
        ["Perlu diserahkan", "0", "Dikirim atau menunggu diambil"],
        ["Kembali ke gudang", "0", "0 perlu diterima, 0 perlu diperiksa"],
        ["Telat", "0", "Semua kembali tepat waktu"],
      ],
    )
  })
  it("yang harus keluar hari ini termasuk yang sudah lewat, eSIM tidak dihitung", () => {
    const figures = figuresOf({
      today,
      days: [],
      fleet: [],
      tasks: [task("prepare", "2026-12-30"), task("prepare", today), task("prepare", "2027-01-02"), task("hand_over", today), task("receive", today), task("inspect", today), task("inspect", today), task("chase", today), task("esim", today)],
    })
    assert.deepStrictEqual(
      figures.map((figure) => [figure.value, figure.note]),
      [
        ["3", "2 harus keluar hari ini"],
        ["1", "Dikirim atau menunggu diambil"],
        ["3", "1 perlu diterima, 2 perlu diperiksa"],
        ["1", "Lewat batas kembali, belum ada kabar"],
      ],
    )
  })
})

describe("grafik dan keadaan modem", () => {
  it("modem keluar dan kembali berpasangan per hari", () => {
    assert.deepStrictEqual(barsOf([{ date: today, out: 2, back: 0 }]), [{ date: today, first: 2, second: 0 }])
  })
  it("keadaan modem per jenis, urut gudang, keluar, perbaikan, hilang", () => {
    const rows = fleetRows([{ tier: "ultra", home: 2, out: 3, repair: 1, lost: 0 }])
    assert.deepStrictEqual(rows, [
      {
        label: "Ultra 5G",
        note: "2 dari 6 di gudang",
        parts: [
          { label: "Di gudang", value: 2, tone: "neutral" },
          { label: "Keluar", value: 3, tone: "info" },
          { label: "Perbaikan", value: 1, tone: "waiting" },
          { label: "Hilang", value: 0, tone: "failed" },
        ],
      },
    ])
  })
})
