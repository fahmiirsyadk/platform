"use client"

import type { TeamMember } from "@rent/domain"
import { Button, type DataColumn, DataTable } from "@rent/ui/dashboard"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useMemo, useState } from "react"
import { AdminFailed } from "@/features/admin/gate"
import { MemberDialog, RemoveDialog } from "@/features/admin/member-dialogs"
import { staffMeAtom } from "@/features/session"
import { teamAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue } from "@/lib/atoms"
import { formatClock, roleHint, roleLabel } from "@/lib/labels"

type Open = { readonly kind: "save"; readonly member: TeamMember | null } | { readonly kind: "remove"; readonly member: TeamMember }

export function TeamScreen() {
  const result = useAtomValue(teamAtom)
  const refresh = useAtomRefresh(teamAtom)
  const team = Option.getOrUndefined(AsyncResult.value(result))
  const me = Option.getOrUndefined(AsyncResult.value(useAtomValue(staffMeAtom)))?.contact
  const [open, setOpen] = useState<Open | null>(null)

  const columns = useMemo<ReadonlyArray<DataColumn<TeamMember>>>(
    () => [
      {
        id: "name",
        title: "Nama",
        width: 260,
        value: (m) => `${m.name} ${m.contact}`,
        cell: (m) => (
          <>
            <span className="block truncate font-semibold">
              {m.name}
              {m.contact === me ? <span className="font-normal text-ink-soft"> (kamu)</span> : null}
            </span>
            <span className="block truncate text-ink-soft">{m.contact}</span>
          </>
        ),
      },
      {
        id: "role",
        title: "Peran",
        width: 280,
        value: (m) => roleLabel[m.role],
        cell: (m) => (
          <>
            <span className="block">{roleLabel[m.role]}</span>
            <span className="block whitespace-normal text-ink-soft">{roleHint[m.role]}</span>
          </>
        ),
      },
      { id: "seen", title: "Terakhir masuk", width: 190, value: (m) => m.lastSignIn ?? 0, cell: (m) => (m.lastSignIn ? formatClock(m.lastSignIn) : <span className="text-ink-soft">Belum tercatat</span>) },
      {
        id: "act",
        title: "Tindakan",
        width: 200,
        end: true,
        fixed: true,
        value: () => "",
        cell: (m) => (
          <span className="inline-flex gap-2">
            <Button size="sm" aria-label={`Ubah ${m.name}`} onClick={() => setOpen({ kind: "save", member: m })}>
              Ubah
            </Button>
            {m.contact === me ? null : (
              <Button size="sm" aria-label={`Cabut akses ${m.name}`} onClick={() => setOpen({ kind: "remove", member: m })}>
                Cabut
              </Button>
            )}
          </span>
        ),
      },
    ],
    [me],
  )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Staf</h1>
        {team ? (
          <Button tone="main" onClick={() => setOpen({ kind: "save", member: null })}>
            Tambah staf
          </Button>
        ) : null}
      </header>
      {AsyncResult.isFailure(result) ? (
        <AdminFailed cause={result.cause} onRetry={refresh} what="staf" />
      ) : (
        <DataTable title="Yang bisa masuk ke sini" note="Masuk dengan kode ke alamatnya, tanpa kata sandi" rows={team ?? []} rowId={(m) => m.contact} columns={columns} loading={!team} search="Cari nama atau alamat" empty="Belum ada staf." />
      )}
      {open?.kind === "save" ? <MemberDialog member={open.member} onClose={() => setOpen(null)} /> : null}
      {open?.kind === "remove" ? <RemoveDialog member={open.member} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}
