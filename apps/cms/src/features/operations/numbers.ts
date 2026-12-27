import { type FleetRow, type OperationsDay, type OperationsSummary, type OperationsTask, type Work, daysBetween } from "@rent/domain"
import { formatDate } from "@rent/ui"
import type { Figure, ShareRow, StatusTone } from "@rent/ui/dashboard"
import type { PairBar } from "@rent/ui/dashboard/charts"
import { tierLabel, unitStateLabel } from "../../lib/labels.ts"

export const workLabel: Record<Work, string> = {
  prepare: "Siapkan",
  hand_over: "Serahkan",
  receive: "Terima kembali",
  inspect: "Periksa modem",
  chase: "Tagih pengembalian",
  esim: "Terbitkan eSIM",
}

export function dueText(today: string, due: string): { readonly tone: StatusTone; readonly text: string } {
  const days = daysBetween(today, due)
  if (days < 0) return { tone: "failed", text: `Lewat ${-days} hari` }
  if (days === 0) return { tone: "waiting", text: "Hari ini" }
  if (days === 1) return { tone: "neutral", text: "Besok" }
  return { tone: "neutral", text: formatDate(due, "short") }
}

export function figuresOf({ today, tasks }: OperationsSummary): ReadonlyArray<Figure> {
  const of = (work: Work): ReadonlyArray<OperationsTask> => tasks.filter((task) => task.work === work)
  const prepare = of("prepare")
  const receive = of("receive").length
  const inspect = of("inspect").length
  const chase = of("chase").length
  const dueToday = prepare.filter((task) => task.due <= today).length
  return [
    { label: "Perlu disiapkan", value: String(prepare.length), note: dueToday > 0 ? `${dueToday} harus keluar hari ini` : "Belum ada yang mendesak" },
    { label: "Perlu diserahkan", value: String(of("hand_over").length), note: "Dikirim atau menunggu diambil" },
    { label: "Kembali ke gudang", value: String(receive + inspect), note: `${receive} perlu diterima, ${inspect} perlu diperiksa` },
    { label: "Telat", value: String(chase), note: chase > 0 ? "Lewat batas kembali, belum ada kabar" : "Semua kembali tepat waktu" },
  ]
}

export const barsOf = (days: ReadonlyArray<OperationsDay>): ReadonlyArray<PairBar> => days.map((day) => ({ date: day.date, first: day.out, second: day.back }))

export const fleetRows = (fleet: ReadonlyArray<FleetRow>): ReadonlyArray<ShareRow> =>
  fleet.map((row): ShareRow => {
    const total = row.home + row.out + row.repair + row.lost
    return {
      label: tierLabel[row.tier],
      note: `${row.home} dari ${total} di gudang`,
      parts: [
        { label: unitStateLabel.home, value: row.home, tone: "neutral" },
        { label: unitStateLabel.out, value: row.out, tone: "info" },
        { label: unitStateLabel.repair, value: row.repair, tone: "waiting" },
        { label: unitStateLabel.lost, value: row.lost, tone: "failed" },
      ],
    }
  })
