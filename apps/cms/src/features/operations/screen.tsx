"use client"

import { type OperationsSummary, type OperationsTask, Work } from "@rent/domain"
import { Button, type DataColumn, DataTable, Figures, Notice, Panel, SelectField, Shares, Status } from "@rent/ui/dashboard"
import { Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Fragment, useMemo } from "react"
import { PairBars } from "@/components/charts"
import { Failed, Loading, OrderLink } from "@/components/list"
import { barsOf, dueText, figuresOf, fleetRows, workLabel } from "@/features/operations/numbers"
import { useOrderCommands } from "@/features/orders/command"
import { type Command, commandsFor } from "@/lib/actions"
import { errorOf, operationsAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { destinationName, productLabel, statusLabel } from "@/lib/labels"

const all = "semua"
const none: ReadonlyArray<OperationsTask> = []
const isWork = Schema.is(Work)
const works = Object.keys(workLabel).filter(isWork)

const workOptions = [{ value: all, label: "Semua pekerjaan" }, ...works.map((value) => ({ value, label: workLabel[value] }))]

function columnsOf({ today, busy, start }: { readonly today: string; readonly busy: string | null; readonly start: (code: string, command: Command) => void }): ReadonlyArray<DataColumn<OperationsTask>> {
  return [
    {
      id: "due",
      title: "Tenggat",
      width: 150,
      value: (task) => task.due,
      cell: (task) => {
        const { tone, text } = dueText(today, task.due)
        return <Status tone={tone}>{text}</Status>
      },
    },
    {
      id: "order",
      title: "Pesanan",
      width: 200,
      value: (task) => `${task.code} ${task.customer}`,
      cell: (task) => (
        <>
          <OrderLink code={task.code} />
          <span className="block truncate text-ink-soft">{task.customer}</span>
        </>
      ),
    },
    {
      id: "work",
      title: "Pekerjaan",
      width: 190,
      value: (task) => workLabel[task.work],
      cell: (task) => (
        <>
          <span className="block">{workLabel[task.work]}</span>
          <span className="block text-caption text-ink-soft">{statusLabel[task.status]}</span>
        </>
      ),
    },
    {
      id: "product",
      title: "Produk",
      width: 220,
      value: (task) => `${productLabel(task.plan)} ${destinationName(task.destination)} ${task.units.join(" ")}`,
      cell: (task) => (
        <>
          <span className="block truncate">{task.quantity > 1 ? `${task.quantity} × ${productLabel(task.plan)}` : productLabel(task.plan)}</span>
          <span className="block whitespace-normal text-ink-soft">
            {destinationName(task.destination)}
            {task.units.map((unit) => (
              <Fragment key={unit}>
                , <span className="whitespace-nowrap">{unit}</span>
              </Fragment>
            ))}
          </span>
        </>
      ),
    },
    {
      id: "act",
      title: "Tindakan",
      width: 190,
      end: true,
      fixed: true,
      value: () => "",
      cell: (task) => {
        const command = commandsFor({ kind: task.plan.kind, status: task.status, delivery: task.delivery })[0]
        return command ? (
          <Button size="sm" aria-label={`${command.label} ${task.code}`} disabled={busy !== null} onClick={() => start(task.code, command)}>
            {command.label}
          </Button>
        ) : null
      },
    },
  ]
}

function Fleet({ summary }: { readonly summary: OperationsSummary | undefined }) {
  return (
    <Panel
      title="Keadaan modem"
      actions={
        <Link href="/modem" className="control inline-flex min-h-10 items-center text-small text-brand-ink underline-offset-4 hover:underline">
          Lihat semua
        </Link>
      }
    >
      {summary ? <Shares label="Keadaan modem per jenis" rows={fleetRows(summary.fleet)} /> : <Loading rows={3} />}
    </Panel>
  )
}

export function OperationsScreen() {
  const params = useSearchParams()
  const router = useRouter()
  const rawWork = params.get("kerja")
  const picked = isWork(rawWork) ? rawWork : undefined
  const result = useAtomValue(operationsAtom)
  const refresh = useAtomRefresh(operationsAtom)
  const { start, busy, error, dialog } = useOrderCommands({ onFailed: refresh })
  const summary = Option.getOrUndefined(AsyncResult.value(result))
  const refused = AsyncResult.isFailure(result) && (errorOf(result.cause) as { readonly _tag?: string } | undefined)?._tag === "NotStaff"
  const tasks = summary?.tasks ?? none
  const rows = useMemo(() => (picked ? tasks.filter((task) => task.work === picked) : tasks), [tasks, picked])
  const columns = useMemo(() => columnsOf({ today: summary?.today ?? "", busy, start }), [summary, busy, start])

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Operasional</h1>
      </header>
      {refused ? (
        <p className="text-ink-soft">Layar ini untuk staf operasional. Minta admin mengubah peranmu kalau memang perlu.</p>
      ) : AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="operasional" />
      ) : (
        <>
          {summary ? <Figures label="Angka operasional" items={figuresOf(summary)} /> : <Loading rows={2} />}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel title="Modem keluar dan kembali" note="7 hari ke depan. Yang terlewat dihitung hari ini">
              {summary ? <PairBars label="Modem keluar dan kembali per hari" bars={barsOf(summary.days)} names={["Keluar", "Harus kembali"]} unit="modem" /> : <Loading rows={5} />}
            </Panel>
            <Fleet summary={summary} />
          </div>
          {error ? (
            <Notice tone="error">
              {error.code}: {error.message}
            </Notice>
          ) : null}
          <DataTable
            title="Antrean kerja"
            note="Yang tenggatnya paling dekat dulu"
            rows={rows}
            rowId={(task) => task.code}
            columns={columns}
            loading={!summary}
            first={{ column: "due", descending: false }}
            search="Cari pesanan atau modem"
            empty="Tidak ada yang menunggu dikerjakan."
            actions={
              <SelectField
                compact
                label="Pekerjaan"
                options={workOptions}
                value={picked ?? all}
                onValueChange={(next) => router.replace(isWork(next) ? `/operasional?kerja=${next}` : "/operasional", { scroll: false })}
              />
            }
          />
        </>
      )}
      {dialog}
    </div>
  )
}
