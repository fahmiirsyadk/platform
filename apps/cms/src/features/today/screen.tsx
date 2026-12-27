"use client"

import type { DailyReport } from "@rent/api-contract"
import { formatDate, rupiah } from "@rent/ui"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { Troubles } from "@/features/admin/troubles"
import { reportAtom, staffMeAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { Failed, Loading } from "@/components/list"
import { Option } from "effect"

interface Item {
  readonly label: string
  readonly value: string
  readonly note: string
  readonly href: string
}

function items(report: DailyReport): ReadonlyArray<Item> {
  return [
    { label: "Penjualan hari ini", value: rupiah(report.sales), note: `${report.paidOrders} pesanan dibayar. Yang batal sudah dikurangkan`, href: "/pesanan" },
    { label: "Perlu disiapkan", value: String(report.toPrepare), note: "Sudah dibayar, belum mulai disiapkan", href: "/pesanan?status=paid" },
    { label: "Perlu diterima", value: String(report.toReceive), note: "Modem yang sedang dalam perjalanan kembali", href: "/pesanan?status=return_in_transit" },
    { label: "Perlu diperiksa", value: String(report.toInspect), note: "Modem sudah di gudang, depositnya menunggu", href: "/pesanan?status=received" },
    { label: "Telat", value: String(report.overdue), note: "Lewat tanggal kembali", href: "/pesanan?status=overdue" },
    { label: "Laporan belum dijawab", value: String(report.supportWaiting), note: "Pelanggan yang menunggu jawaban", href: "/bantuan" },
    { label: "Uang harus ditransfer", value: String(report.refundsReady), note: "Pengembalian yang rekeningnya sudah ada", href: "/pengembalian" },
    { label: "Modem di gudang", value: `${report.unitsHome} dari ${report.unitsTotal}`, note: "Modem yang bisa disewakan sekarang", href: "/modem" },
  ]
}

export function TodayScreen() {
  const result = useAtomValue(reportAtom)
  const refresh = useAtomRefresh(reportAtom)
  const report = Option.getOrUndefined(AsyncResult.value(result))
  const me = Option.getOrNull(AsyncResult.value(useAtomValue(staffMeAtom)))
  return (
    <div className="grid max-w-4xl gap-6">
      <header>
        <h1 className="text-title font-semibold tracking-tight">Hari ini</h1>
        {report ? <p className="text-ink-soft">{formatDate(report.date, "long")}</p> : null}
      </header>
      {me?.role === "admin" ? <Troubles /> : null}
      {AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="hari ini" />
      ) : !report ? (
        <Loading rows={6} />
      ) : (
        <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-[16px] border border-line bg-line sm:grid-cols-2">
          {items(report).map((item) => (
            <li key={item.label} className="bg-white sm:first:col-span-2 sm:last:even:col-span-2">
              <Link href={item.href} className="grid h-full gap-1 p-5 hover:bg-fog focus-visible:outline-2 focus-visible:outline-brand-ink">
                <span className="text-small text-ink-soft">{item.label}</span>
                <span className="tnum text-heading font-semibold">{item.value}</span>
                <span className="text-caption text-ink-soft">{item.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
