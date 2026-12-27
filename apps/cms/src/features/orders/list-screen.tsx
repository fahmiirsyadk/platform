"use client"

import { type OrderStatus, OrderStatus as OrderStatusSchema, type StaffOrder } from "@rent/domain"
import { formatDate, rupiah } from "@rent/ui"
import { type DataColumn, DataTable, SelectField } from "@rent/ui/dashboard"
import { Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { Failed, OrderLink, StatusBadge } from "@/components/list"
import { ordersAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { allStatuses, productLabel, statusLabel, destinationName } from "@/lib/labels"

const all = "semua"
const none: ReadonlyArray<StaffOrder> = []
const isStatus = Schema.is(OrderStatusSchema)
const day = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })

const columns: ReadonlyArray<DataColumn<StaffOrder>> = [
  { id: "code", title: "Kode", width: 145, value: (o) => o.code, cell: (o) => <OrderLink code={o.code} /> },
  { id: "customer", title: "Pelanggan", width: 160, value: (o) => o.customer },
  {
    id: "product",
    title: "Paket",
    width: 210,
    value: (o) => destinationName(o.destination),
    cell: (o) => (
      <>
        <span className="block truncate">{destinationName(o.destination)}</span>
        <span className="block truncate text-ink-soft">{productLabel(o.plan)}</span>
      </>
    ),
  },
  { id: "date", title: "Tanggal", width: 110, value: (o) => o.start ?? new Date(o.createdAt).toISOString(), cell: (o) => (o.start ? formatDate(o.start, "short") : day.format(new Date(o.createdAt))) },
  { id: "status", title: "Status", width: 170, value: (o) => statusLabel[o.status], cell: (o) => <StatusBadge status={o.status} /> },
  { id: "total", title: "Total", width: 130, end: true, value: (o) => o.total, cell: (o) => <span className="tnum">{rupiah(o.total)}</span> },
]

export function OrdersScreen() {
  const params = useSearchParams()
  const router = useRouter()
  const rawStatus = params.get("status")
  const status: OrderStatus | undefined = rawStatus && isStatus(rawStatus) ? rawStatus : undefined
  const [text, setText] = useState(params.get("q") ?? "")
  const [search, setSearch] = useState(text)

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    const query = new URLSearchParams()
    if (status) query.set("status", status)
    if (search) query.set("q", search)
    const next = query.size > 0 ? `/pesanan?${query.toString()}` : "/pesanan"
    router.replace(next, { scroll: false })
  }, [status, search, router])

  const result = useAtomValue(ordersAtom({ status, search }))
  const refresh = useAtomRefresh(ordersAtom({ status, search }))
  const orders = Option.getOrUndefined(AsyncResult.value(result))

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <h1 className="text-title">Pesanan</h1>
      {AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="pesanan" />
      ) : (
        <DataTable
          title="Daftar pesanan"
          rows={orders ?? none}
          rowId={(o) => o.code}
          columns={columns}
          loading={!orders}
          search="Cari kode, nama, atau email"
          remote={{ query: text, onQueryChange: setText }}
          empty={status ? "Tidak ada pesanan dengan status ini." : "Belum ada pesanan."}
          actions={
            <SelectField
              compact
              label="Status"
              options={[{ value: all, label: "Semua status" }, ...allStatuses.map((value) => ({ value, label: statusLabel[value] }))]}
              value={status ?? all}
              onValueChange={(next) => router.replace(`/pesanan?${new URLSearchParams({ ...(isStatus(next) ? { status: next } : {}), ...(search ? { q: search } : {}) }).toString()}`, { scroll: false })}
            />
          }
        />
      )}
    </div>
  )
}
