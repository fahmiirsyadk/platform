"use client"

import type { FinanceDay, FinanceInvoice, FinanceRange, FinanceSummary, StaffRefund } from "@rent/domain"
import { rupiah } from "@rent/ui"
import { Button, type DataColumn, DataTable, Figures, Panel, Status } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { useMemo, useState } from "react"
import { DailyBars } from "@/components/charts"
import { Failed, Loading, OrderLink } from "@/components/list"
import { netOf, shortRupiah, totalsOf } from "@/features/finance/numbers"
import { ProofDialog } from "@/features/finance/proof-dialog"
import { useRange } from "@/features/range"
import { errorOf, financeAtom, invoicesAtom, refundsAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { causeLabel, formatClock, kindLabel } from "@/lib/labels"

const barOf = (day: FinanceDay) => ({
  date: day.date,
  value: netOf(day),
  parts: [
    { label: "Invoice", value: rupiah(day.invoiced) },
    ...(day.credited > 0 ? [{ label: "Nota kredit", value: rupiah(-day.credited) }] : []),
    { label: "Pesanan", value: String(day.orders) },
  ],
})

const compared = (range: FinanceRange, change: number | undefined) => (change === undefined ? "Belum ada pembandingnya" : `Dibanding ${range} hari sebelumnya`)

function Numbers({ summary, range }: { readonly summary: FinanceSummary; readonly range: FinanceRange }) {
  const { sales, orders, salesChange, ordersChange } = totalsOf(summary)
  const { refundsReady, refundsWaiting, depositsHeld } = summary
  return (
    <Figures
      label="Angka keuangan"
      items={[
        { label: "Penjualan bersih", value: rupiah(sales), change: salesChange, note: compared(range, salesChange) },
        { label: "Pesanan dibayar", value: String(orders), change: ordersChange, note: compared(range, ordersChange) },
        {
          label: "Harus dikembalikan",
          value: rupiah(refundsReady.amount + refundsWaiting.amount),
          note: `${refundsReady.count} siap ditransfer, ${refundsWaiting.count} menunggu rekening`,
        },
        { label: "Deposit dititipkan", value: rupiah(depositsHeld.amount), note: `${depositsHeld.count} pesanan. Bukan penjualan` },
      ]}
    />
  )
}

function ToTransfer({ onSend }: { readonly onSend: (refund: StaffRefund) => void }) {
  const result = useAtomValue(refundsAtom)
  const refresh = useAtomRefresh(refundsAtom)
  const refunds = Option.getOrUndefined(AsyncResult.value(result))
  const ready = refunds?.filter((refund) => refund.account)
  return (
    <Panel
      title="Perlu ditransfer"
      flush
      actions={
        <Link href="/pengembalian" className="control inline-flex min-h-10 items-center text-small text-brand-ink underline-offset-4 hover:underline">
          Lihat semua
        </Link>
      }
    >
      {AsyncResult.isFailure(result) ? (
        <div className="p-4">
          <Failed onRetry={refresh} what="pengembalian" />
        </div>
      ) : !ready ? (
        <div className="p-4">
          <Loading rows={3} />
        </div>
      ) : ready.length === 0 ? (
        <p className="p-6 text-center text-small text-ink-soft">Semua pengembalian sudah ditransfer.</p>
      ) : (
        <ul className="divide-y divide-line">
          {ready.slice(0, 4).map((refund) => (
            <li key={refund.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="tnum font-semibold">{rupiah(refund.amount)}</p>
                <p className="truncate text-caption text-ink-soft">
                  {causeLabel[refund.cause]}, {refund.account?.owner}
                </p>
              </div>
              <Button size="sm" onClick={() => onSend(refund)}>
                Catat
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

const invoiceState = ({ charge, credited }: FinanceInvoice) => (credited === 0 ? "Lunas" : credited >= charge ? "Dikembalikan" : "Sebagian dikembalikan")

const invoiceColumns: ReadonlyArray<DataColumn<FinanceInvoice>> = [
  {
    id: "issued",
    title: "Invoice",
    width: 195,
    value: (i) => `${i.issuedAt} ${i.number}`,
    cell: (i) => (
      <>
        <span className="block font-semibold">{i.number}</span>
        <span className="text-ink-soft">{formatClock(i.issuedAt)}</span>
      </>
    ),
  },
  {
    id: "customer",
    title: "Pelanggan",
    width: 180,
    value: (i) => `${i.customer} ${i.orderCode}`,
    cell: (i) => (
      <>
        <span className="block truncate">{i.customer}</span>
        <OrderLink code={i.orderCode} />
      </>
    ),
  },
  { id: "kind", title: "Produk", width: 100, value: (i) => kindLabel[i.kind] },
  { id: "state", title: "Keadaan", width: 170, value: invoiceState, cell: (i) => <Status tone={i.credited === 0 ? "info" : "neutral"}>{invoiceState(i)}</Status> },
  { id: "deposit", title: "Deposit", width: 125, end: true, value: (i) => i.deposit, cell: (i) => <span className="tnum text-ink-soft">{i.deposit > 0 ? rupiah(i.deposit) : "Tanpa"}</span> },
  {
    id: "charge",
    title: "Penjualan",
    width: 130,
    end: true,
    value: (i) => i.charge - i.credited,
    cell: (i) => <span className="tnum font-semibold">{rupiah(i.charge - i.credited)}</span>,
  },
]

function Invoices({ range }: { readonly range: FinanceRange }) {
  const result = useAtomValue(invoicesAtom(range))
  const refresh = useAtomRefresh(invoicesAtom(range))
  const invoices = Option.getOrUndefined(AsyncResult.value(result))
  if (AsyncResult.isFailure(result)) return <Failed onRetry={refresh} what="invoice" />
  return (
    <DataTable
      title="Invoice"
      note="Penjualan sesudah dikurangi nota kredit, tanpa deposit"
      rows={invoices ?? []}
      rowId={(i) => i.number}
      columns={invoiceColumns}
      loading={!invoices}
      first={{ column: "issued", descending: true }}
      search="Cari invoice atau pelanggan"
      empty="Belum ada invoice di rentang ini."
    />
  )
}

export function FinanceScreen() {
  const { range, picker } = useRange("/keuangan")
  const result = useAtomValue(financeAtom(range))
  const refresh = useAtomRefresh(financeAtom(range))
  const summary = Option.getOrUndefined(AsyncResult.value(result))
  const bars = useMemo(() => summary?.days.map(barOf), [summary])
  const [sending, setSending] = useState<StaffRefund | null>(null)
  const refused = AsyncResult.isFailure(result) && (errorOf(result.cause) as { readonly _tag?: string } | undefined)?._tag === "NotStaff"

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Keuangan</h1>
        {picker}
      </header>
      {refused ? (
        <p className="text-ink-soft">Layar ini untuk staf keuangan. Minta admin mengubah peranmu kalau memang perlu.</p>
      ) : AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="keuangan" />
      ) : (
        <>
          {summary ? <Numbers summary={summary} range={range} /> : <Loading rows={2} />}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel title="Penjualan per hari" note="Invoice dikurangi nota kredit">
              {bars ? <DailyBars label={`Penjualan per hari, ${range} hari terakhir`} bars={bars} format={rupiah} short={shortRupiah} /> : <Loading rows={5} />}
            </Panel>
            <ToTransfer onSend={setSending} />
          </div>
          <Invoices range={range} />
        </>
      )}
      {sending ? <ProofDialog refund={sending} onClose={() => setSending(null)} /> : null}
    </div>
  )
}
