"use client"

import type { AuditEntry } from "@rent/domain"
import { type DataColumn, DataTable } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { OrderLink } from "@/components/list"
import { noteOf, orderOf, targetOf } from "@/features/admin/audit"
import { AdminFailed } from "@/features/admin/gate"
import { useRange } from "@/features/range"
import { auditAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { auditLabel, formatClock } from "@/lib/labels"

const columns: ReadonlyArray<DataColumn<AuditEntry>> = [
  { id: "at", title: "Waktu", width: 170, value: (e) => e.at, cell: (e) => <span className="tnum">{formatClock(e.at)}</span> },
  { id: "action", title: "Tindakan", width: 180, value: (e) => auditLabel[e.action] },
  {
    id: "target",
    title: "Yang dikenai",
    width: 320,
    value: (e) => [orderOf(e) ?? targetOf(e), noteOf(e)].filter(Boolean).join(", "),
    cell: (e) => {
      const order = orderOf(e)
      const [target, note] = [targetOf(e), noteOf(e)]
      return (
        <>
          {order ? <OrderLink code={order} /> : target ? <span className="block wrap-anywhere whitespace-normal">{target}</span> : null}
          {note ? <span className="block wrap-anywhere whitespace-normal text-ink-soft">{note}</span> : null}
        </>
      )
    },
  },
  {
    id: "staff",
    title: "Staf",
    width: 220,
    value: (e) => `${e.name ?? ""} ${e.staff}`,
    cell: (e) => (
      <>
        <span className="block truncate">{e.name ?? "Bukan staf lagi"}</span>
        <span className="block truncate text-ink-soft">{e.staff}</span>
      </>
    ),
  },
]

export function AuditScreen() {
  const { range, picker } = useRange("/catatan")
  const result = useAtomValue(auditAtom(range))
  const refresh = useAtomRefresh(auditAtom(range))
  const entries = Option.getOrUndefined(AsyncResult.value(result))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Catatan</h1>
        {picker}
      </header>
      {AsyncResult.isFailure(result) ? (
        <AdminFailed cause={result.cause} onRetry={refresh} what="catatan" />
      ) : (
        <DataTable
          title="Yang dilakukan staf"
          note="Tidak bisa diubah atau dihapus dari sini. Paling banyak 1.000 yang terbaru"
          rows={entries ?? []}
          rowId={(e) => e.id}
          columns={columns}
          loading={!entries}
          first={{ column: "at", descending: true }}
          search="Cari staf, pesanan, atau tindakan"
          empty="Belum ada catatan di rentang ini."
        />
      )}
    </div>
  )
}
