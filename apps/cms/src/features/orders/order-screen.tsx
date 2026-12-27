"use client"

import { Button, Details, Empty, History, Notice, Panel } from "@rent/ui/dashboard"
import { Cause, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { Failed, Loading, StatusBadge } from "@/components/list"
import { dataOf, historyOf, invoiceNoteOf, moneyOf, refundsOf } from "@/features/orders/details"
import { useOrderCommands } from "@/features/orders/command"
import { commandsFor } from "@/lib/actions"
import { orderAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { productLabel } from "@/lib/labels"

export function OrderScreen({ code }: { readonly code: string }) {
  const result = useAtomValue(orderAtom(code))
  const refresh = useAtomRefresh(orderAtom(code))
  const { start, busy, error, dialog } = useOrderCommands({ onFailed: refresh })
  const order = Option.getOrUndefined(AsyncResult.value(result))

  if (AsyncResult.isFailure(result) && result.cause.reasons.some((reason) => Cause.isFailReason(reason) && reason.error._tag === "OrderNotFound")) {
    return <Empty title="Pesanan tidak ketemu">Periksa lagi kodenya di daftar pesanan.</Empty>
  }
  if (AsyncResult.isFailure(result)) {
    return <Failed onRetry={refresh} what="pesanan" />
  }
  if (!order) return <Loading rows={4} />

  const commands = commandsFor({ kind: order.plan.kind, status: order.status, delivery: order.delivery.method })
  const refunds = refundsOf(order)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="grid gap-2">
        <Link href="/pesanan" className="w-fit text-small font-semibold text-brand-ink underline-offset-4 hover:underline">
          Kembali ke pesanan
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid min-w-0 gap-1">
            <h1 className="flex flex-wrap items-center gap-3 text-title">
              <span className="tnum">{order.code}</span>
              <StatusBadge status={order.status} />
            </h1>
            <p className="text-ink-soft">{productLabel(order.plan)}</p>
            {commands.length === 0 ? <p className="text-small text-ink-soft">Tidak ada yang perlu dilakukan staf untuk status ini.</p> : null}
          </div>
          {commands.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {commands.map((command) => (
                <Button key={command.action} tone={command.irreversible ? "plain" : "main"} disabled={busy !== null} onClick={() => start(code, command)}>
                  {command.label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      </header>

      {error ? (
        <Notice tone="error">
          {error.message}
          {error.message.includes("muat ulang") ? (
            <>
              {" "}
              <Button tone="link" size="inline" onClick={refresh} className="underline">
                Muat ulang
              </Button>
            </>
          ) : null}
        </Notice>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <Panel title="Data pesanan">
            <Details items={dataOf(order)} />
          </Panel>
          <Panel title="Uang" note={invoiceNoteOf(order)}>
            <Details items={moneyOf(order)} amounts />
          </Panel>
          {refunds ? (
            <Panel title="Pengembalian uang">
              <Details items={refunds} />
            </Panel>
          ) : null}
        </div>

        <Panel title="Riwayat">
          <History label="Riwayat status" items={historyOf(order)} />
        </Panel>
      </div>

      {dialog}
    </div>
  )
}
