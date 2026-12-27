"use client"

import type { StaffRefund } from "@rent/domain"
import { rupiah } from "@rent/ui"
import { Button, type DataColumn, DataTable, Status } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useMemo, useState } from "react"
import { Failed, OrderLink } from "@/components/list"
import { ProofDialog } from "@/features/finance/proof-dialog"
import { staffMeAtom } from "@/features/session"
import { refundsAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { causeLabel } from "@/lib/labels"

const accountText = ({ account }: StaffRefund) => (account ? `${account.bank} ${account.number}, ${account.owner}` : "")

export function RefundsScreen() {
  const result = useAtomValue(refundsAtom)
  const refresh = useAtomRefresh(refundsAtom)
  const refunds = Option.getOrUndefined(AsyncResult.value(result))
  const staff = Option.getOrUndefined(AsyncResult.value(useAtomValue(staffMeAtom)))
  const maySend = staff?.role === "admin" || staff?.role === "finance"
  const [open, setOpen] = useState<StaffRefund | null>(null)

  const columns = useMemo<ReadonlyArray<DataColumn<StaffRefund>>>(
    () => [
      { id: "order", title: "Pesanan", width: 170, value: (r) => r.orderCode, cell: (r) => <OrderLink code={r.orderCode} /> },
      { id: "cause", title: "Sebab", width: 170, value: (r) => causeLabel[r.cause] },
      { id: "account", title: "Rekening", width: 280, value: accountText, cell: (r) => (r.account ? accountText(r) : <Status tone="waiting">Menunggu pelanggan</Status>) },
      { id: "amount", title: "Jumlah", width: 140, end: true, value: (r) => r.amount, cell: (r) => <span className="tnum">{rupiah(r.amount)}</span> },
      {
        id: "act",
        title: "Tindakan",
        width: 180,
        end: true,
        fixed: true,
        value: () => "",
        cell: (r) =>
          r.account && maySend ? (
            <Button size="sm" onClick={() => setOpen(r)}>
              Sudah ditransfer
            </Button>
          ) : null,
      },
    ],
    [maySend],
  )

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-title">Pengembalian uang</h1>
        <p className="text-ink-soft">Transfer dulu, lalu catat nomor buktinya.</p>
      </header>
      {AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="pengembalian" />
      ) : (
        <DataTable
          title="Antrean"
          rows={refunds ?? []}
          rowId={(r) => r.id}
          columns={columns}
          loading={!refunds}
          search="Cari pesanan atau rekening"
          empty="Tidak ada uang yang perlu dikembalikan."
        />
      )}
      {open ? <ProofDialog refund={open} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}
