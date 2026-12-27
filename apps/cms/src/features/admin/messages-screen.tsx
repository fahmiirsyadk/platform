"use client"

import type { MessageBoard, PendingMessage } from "@rent/domain"
import { toast } from "@rent/ui"
import { Button, type DataColumn, DataTable, Figures, Notice, Status } from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useCallback, useMemo, useState } from "react"
import { Loading, OrderLink } from "@/components/list"
import { AdminFailed } from "@/features/admin/gate"
import { pendingState } from "@/features/admin/pending"
import { messagesAtom, resendMessageAtom, staffKey } from "@/lib/api"
import { useAtomRefresh, useAtomValue, useSetAtom } from "@/lib/atoms"
import { channelLabel, formatClock, templateLabel } from "@/lib/labels"
import { failureOf, messageOf } from "@/lib/messages"

const Numbers = ({ board }: { readonly board: MessageBoard }) => (
  <Figures
    label="Angka pesan"
    items={[
      { label: "Gagal", value: String(board.failed), note: board.failed > 0 ? "Sudah dicoba berkali-kali, menunggu dikirim ulang" : "Tidak ada yang perlu diurus" },
      { label: "Sedang diurus", value: String(board.waiting), note: "Antre atau dicoba lagi otomatis" },
      { label: "Terjadwal", value: String(board.scheduled), note: "Belum waktunya dikirim" },
      { label: "Terkirim", value: String(board.sent), note: "7 hari terakhir" },
    ]}
  />
)

export function MessagesScreen() {
  const result = useAtomValue(messagesAtom)
  const refresh = useAtomRefresh(messagesAtom)
  const resend = useSetAtom(resendMessageAtom, { mode: "promiseExit" })
  const board = Option.getOrUndefined(AsyncResult.value(result))
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const again = useCallback(
    async (id: string) => {
      setBusy(id)
      setError(null)
      const exit = await resend({ params: { id }, ...staffKey })
      setBusy(null)
      if (Exit.isSuccess(exit)) return toast("Pesannya diantrekan lagi")
      setError(messageOf(failureOf(exit)))
      refresh()
    },
    [resend, refresh],
  )

  const columns = useMemo<ReadonlyArray<DataColumn<PendingMessage>>>(() => {
    const now = Date.now()
    return [
      {
        id: "message",
        title: "Pesan",
        width: 240,
        value: (m) => `${templateLabel[m.template]} ${channelLabel[m.channel]}`,
        cell: (m) => (
          <>
            <span className="block">{templateLabel[m.template]}</span>
            <span className="block text-ink-soft">{channelLabel[m.channel]}</span>
          </>
        ),
      },
      { id: "order", title: "Pesanan", width: 170, value: (m) => m.orderCode, cell: (m) => <OrderLink code={m.orderCode} /> },
      {
        id: "state",
        title: "Keadaan",
        width: 160,
        value: (m) => pendingState(m, now).text,
        cell: (m) => {
          const { tone, text } = pendingState(m, now)
          return <Status tone={tone}>{text}</Status>
        },
      },
      { id: "attempts", title: "Dicoba", width: 100, value: (m) => m.attempts, cell: (m) => `${m.attempts} kali` },
      { id: "after", title: "Dikirim sesudah", width: 190, value: (m) => m.sendAfter, cell: (m) => (m.state === "failed" ? <span className="text-ink-soft">Tidak dicoba lagi</span> : formatClock(m.sendAfter)) },
      {
        id: "act",
        title: "Tindakan",
        width: 150,
        end: true,
        fixed: true,
        value: () => "",
        cell: (m) =>
          m.state === "failed" ? (
            <Button size="sm" aria-label={`Kirim ulang ${templateLabel[m.template]} untuk ${m.orderCode}`} disabled={busy !== null} onClick={() => void again(m.id)}>
              Kirim ulang
            </Button>
          ) : null,
      },
    ]
  }, [busy, again])

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <h1 className="text-title">Pesan keluar</h1>
      {AsyncResult.isFailure(result) ? (
        <AdminFailed cause={result.cause} onRetry={refresh} what="pesan" />
      ) : (
        <>
          {board ? <Numbers board={board} /> : <Loading rows={2} />}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DataTable title="Belum selesai" note="Yang gagal dulu" rows={board?.pending ?? []} rowId={(m) => m.id} columns={columns} loading={!board} search="Cari pesan atau pesanan" empty="Semua pesan sudah terkirim." />
        </>
      )}
    </div>
  )
}
