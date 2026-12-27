"use client"

import type { SupportBoard, SupportCase } from "@rent/domain"
import { Button, type DataColumn, DataTable, Status, type StatusTone } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useState } from "react"
import { OrderLink } from "@/components/list"
import { AdminFailed } from "@/features/admin/gate"
import { AnswerDialog } from "@/features/support/answer-dialog"
import { supportAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { formatClock, supportLabel, topicLabel } from "@/lib/labels"

const tones = { waiting: "waiting", answered: "info", closed: "neutral" } as const satisfies Record<SupportCase["state"], StatusTone>

const asked = ({ notes }: SupportCase) => notes.findLast(({ from }) => from === "customer")

const summary = ({ waiting, oldest, answered }: SupportBoard): string =>
  [waiting === 0 || oldest === null ? "Tidak ada yang menunggu jawaban" : `${waiting} menunggu jawaban, paling lama sejak ${formatClock(oldest)}`, `${answered} jawaban dikirim dalam 7 hari terakhir`].join(". ")

const columnsFor = (open: (code: string) => void): ReadonlyArray<DataColumn<SupportCase>> => [
  {
    id: "order",
    title: "Pesanan",
    width: 180,
    value: (c) => `${c.orderCode} ${c.customer}`,
    cell: (c) => (
      <>
        <OrderLink code={c.orderCode} />
        <span className="block truncate text-ink-soft">{c.customer}</span>
      </>
    ),
  },
  {
    id: "asked",
    title: "Masalah",
    width: 320,
    value: (c) => c.notes.map(({ text }) => text).join(" "),
    cell: (c) => {
      const note = asked(c)
      return (
        <>
          <span className="block">{note?.topic ? topicLabel[note.topic] : ""}</span>
          <span className="block truncate text-ink-soft">{note?.text}</span>
        </>
      )
    },
  },
  { id: "state", title: "Keadaan", width: 180, value: (c) => supportLabel[c.state], cell: (c) => <Status tone={tones[c.state]}>{supportLabel[c.state]}</Status> },
  { id: "since", title: "Sejak", width: 170, value: (c) => c.since, cell: (c) => <span className="tnum">{formatClock(c.since)}</span> },
  {
    id: "act",
    title: "Tindakan",
    width: 110,
    end: true,
    fixed: true,
    value: () => "",
    cell: (c) => (
      <Button size="sm" aria-label={`${c.state === "waiting" ? "Jawab" : "Buka"} laporan ${c.orderCode}`} onClick={() => open(c.orderCode)}>
        {c.state === "waiting" ? "Jawab" : "Buka"}
      </Button>
    ),
  },
]

const none: ReadonlyArray<SupportCase> = []

export function SupportScreen() {
  const result = useAtomValue(supportAtom)
  const refresh = useAtomRefresh(supportAtom)
  const board = Option.getOrUndefined(AsyncResult.value(result))
  const [open, setOpen] = useState<string | null>(null)
  const [columns] = useState(() => columnsFor(setOpen))
  const item = board?.cases.find(({ orderCode }) => orderCode === open)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header>
        <h1 className="text-title">Bantuan</h1>
        {board ? <p className="text-ink-soft">{summary(board)}.</p> : null}
      </header>
      {AsyncResult.isFailure(result) ? (
        <AdminFailed cause={result.cause} onRetry={refresh} what="laporan" who="operasional dan admin" />
      ) : (
        <DataTable title="Laporan pelanggan" note="Yang paling lama menunggu dulu" rows={board?.cases ?? none} rowId={(c) => c.orderCode} columns={columns} loading={!board} search="Cari pesanan, nama, atau isi laporan" empty="Belum ada laporan dari pelanggan." />
      )}
      {item ? <AnswerDialog key={item.orderCode} item={item} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}
