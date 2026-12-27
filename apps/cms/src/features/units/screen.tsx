"use client"

import type { Unit, UnitState, WifiTier } from "@rent/domain"
import { toast } from "@rent/ui"
import { Button, type DataColumn, DataTable, FormDialog, Segmented, SelectField, Status, TextField } from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useMemo, useState } from "react"
import { Failed, OrderLink } from "@/components/list"
import { staffMeAtom } from "@/features/session"
import { addUnitAtom, setUnitAtom, staffKey, unitsAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue, useSetAtom } from "@/lib/atoms"
import { useForm } from "@/lib/form"
import { failureOf, messageOf } from "@/lib/messages"
import { tierLabel, unitStateLabel } from "@/lib/labels"

const tiers: ReadonlyArray<WifiTier> = ["savvy", "plus", "ultra"]
const states: ReadonlyArray<UnitState> = ["home", "repair", "lost"]
const stateTone = { home: "neutral", out: "info", repair: "waiting", lost: "failed" } as const satisfies Record<UnitState, string>

function StateDialog({ unit, onClose }: { readonly unit: Unit; readonly onClose: () => void }) {
  const set = useSetAtom(setUnitAtom, { mode: "promiseExit" })
  const form = useForm<{ state: UnitState }>({ initial: { state: unit.state } })
  const steps = {
    check: () => ({}),
    send: async ({ state }: { state: UnitState }) => {
      const exit = await set({ params: { id: unit.id }, payload: { state }, ...staffKey })
      if (!Exit.isSuccess(exit)) return { message: messageOf(failureOf(exit)) }
      toast("Keadaan modem diubah")
      onClose()
      return "leaving" as const
    },
  }
  return (
    <FormDialog title={`Ubah keadaan ${unit.id}`} submit="Simpan" disabled={form.values.state === unit.state} sending={form.sending} message={form.message} formRef={form.ref} onSubmit={form.onSubmit(steps)} onClose={onClose}>
      <Segmented label="Keadaan" value={form.values.state} onValueChange={(state) => form.set({ state })} options={states.map((value) => ({ value, label: unitStateLabel[value] }))} />
    </FormDialog>
  )
}

function AddDialog({ onClose }: { readonly onClose: () => void }) {
  const add = useSetAtom(addUnitAtom, { mode: "promiseExit" })
  const form = useForm<{ id: string; tier: WifiTier | "" }>({ initial: { id: "", tier: "" } })
  const steps = {
    check: ({ id, tier }: { id: string; tier: WifiTier | "" }) => ({
      id: id.trim() === "" ? "Isi nomor serinya" : undefined,
      tier: tier === "" ? "Pilih jenisnya" : undefined,
    }),
    send: async ({ id, tier }: { id: string; tier: WifiTier | "" }) => {
      if (tier === "") return { problems: { tier: "Pilih jenisnya" } }
      const exit = await add({ payload: { id: id.trim(), tier }, ...staffKey })
      if (!Exit.isSuccess(exit)) return { message: messageOf(failureOf(exit)) }
      toast("Modem ditambahkan")
      onClose()
      return "leaving" as const
    },
  }
  return (
    <FormDialog title="Tambah modem" submit="Tambah" sending={form.sending} message={form.message} formRef={form.ref} onSubmit={form.onSubmit(steps)} onClose={onClose}>
      <TextField {...form.text("id")} label="Nomor seri" autoComplete="off" />
      <SelectField label="Jenis" options={tiers.map((value) => ({ value, label: tierLabel[value] }))} value={form.values.tier} error={form.problems.tier} onValueChange={(next) => form.set({ tier: tiers.find((tier) => tier === next) ?? "" })} />
    </FormDialog>
  )
}

export function UnitsScreen() {
  const result = useAtomValue(unitsAtom)
  const refresh = useAtomRefresh(unitsAtom)
  const units = Option.getOrUndefined(AsyncResult.value(result))
  const staff = Option.getOrUndefined(AsyncResult.value(useAtomValue(staffMeAtom)))
  const mayEdit = staff?.role === "admin" || staff?.role === "operations"
  const [editing, setEditing] = useState<Unit | null>(null)
  const [adding, setAdding] = useState(false)

  const columns = useMemo<ReadonlyArray<DataColumn<Unit>>>(
    () => [
      { id: "id", title: "Nomor seri", width: 150, value: (u) => u.id, cell: (u) => <span className="tnum font-semibold">{u.id}</span> },
      { id: "tier", title: "Jenis", width: 130, value: (u) => tierLabel[u.tier] },
      { id: "state", title: "Keadaan", width: 160, value: (u) => unitStateLabel[u.state], cell: (u) => <Status tone={stateTone[u.state]}>{unitStateLabel[u.state]}</Status> },
      { id: "order", title: "Pesanan", width: 180, value: (u) => u.orderCode ?? "", cell: (u) => (u.orderCode ? <OrderLink code={u.orderCode} /> : <span className="text-ink-soft">Belum dipakai</span>) },
      {
        id: "act",
        title: "Tindakan",
        width: 160,
        end: true,
        fixed: true,
        value: () => "",
        cell: (u) =>
          u.state === "out" ? (
            <span className="text-ink-soft">Sedang keluar</span>
          ) : mayEdit ? (
            <Button size="sm" aria-label={`Ubah keadaan ${u.id}`} onClick={() => setEditing(u)}>
              Ubah keadaan
            </Button>
          ) : null,
      },
    ],
    [mayEdit],
  )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Modem</h1>
        {mayEdit ? (
          <Button tone="main" onClick={() => setAdding(true)}>
            Tambah modem
          </Button>
        ) : null}
      </header>
      {AsyncResult.isFailure(result) ? (
        <Failed onRetry={refresh} what="modem" />
      ) : (
        <DataTable title="Daftar modem" note="Yang sedang keluar tidak bisa diubah dari sini" rows={units ?? []} rowId={(u) => u.id} columns={columns} loading={!units} search="Cari nomor seri atau pesanan" empty="Belum ada modem." />
      )}
      {editing ? <StateDialog unit={editing} onClose={() => setEditing(null)} /> : null}
      {adding ? <AddDialog onClose={() => setAdding(false)} /> : null}
    </div>
  )
}
