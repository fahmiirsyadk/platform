"use client"

import type { CampaignState, CatalogData, CatalogEntry, CatalogItem, CatalogKind } from "@rent/domain"
import { campaignState, onSale, todayInJakarta } from "@rent/domain"
import { formatDate, toast } from "@rent/ui"
import { Button, type DataColumn, DataTable, QuickSwitch, Segmented, SelectField, Status, type StatusTone } from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import dynamic from "next/dynamic"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import { Failed, Loading } from "@/components/list"
import { type Choice, describe, entryId, fixedKinds, kinds } from "@/features/catalog/form"
import { type CatalogSectionId, catalogSections, findCatalogSection } from "@/features/catalog/sections"
import { staffMeAtom } from "@/features/session"
import { catalogAtom, catalogKey, saveCatalogAtom } from "@/lib/api"
import { useAtomRefresh, useAtomValue, useSetAtom } from "@/lib/atoms"
import { kindLabel } from "@/lib/labels"
import { failureOf, messageOf } from "@/lib/messages"

const CatalogEditor = dynamic(() => import("@/features/catalog/editor").then((module) => module.CatalogEditor), { ssr: false })

const isKind = (value: string | null): value is CatalogKind => kinds.some(({ kind }) => kind === value)

const shelvesIn = (data: CatalogData): ReadonlyArray<Choice> => [
  ...[...data.destinations].sort((a, b) => a.name.localeCompare(b.name, "id")).map(({ slug, name }) => ({ value: slug, label: name })),
  ...data.areas.map(({ kind, id, name }) => ({ value: `${kind}:${id}`, label: `${name}, ${kindLabel[kind]}` })),
]

const shelfOf = ({ item }: CatalogEntry): string | undefined => (item.kind === "plan" ? (item.body.at ?? `${item.body.plan.kind}:${item.body.plan.area}`) : undefined)

interface Row extends ReturnType<typeof describe> {
  readonly entry: CatalogEntry
}

const campaignTone: Record<CampaignState, StatusTone> = { off: "neutral", waiting: "waiting", running: "info", over: "neutral" }

function stateOf({ item, active }: CatalogEntry): { readonly text: string; readonly tone: StatusTone } {
  if (item.kind !== "campaign") return active ? { text: "Tampil", tone: "info" } : { text: "Disembunyikan", tone: "neutral" }
  const state = campaignState(item.body, active, todayInJakarta(Date.now()))
  const text = { off: "Dimatikan", waiting: `Mulai ${formatDate(item.body.from, "short")}`, running: `Berjalan sampai ${formatDate(item.body.until, "short")}`, over: "Sudah selesai" }[state]
  return { text, tone: campaignTone[state] }
}

const amountOf = (item: CatalogItem) => (item.kind !== "plan" ? 0 : item.body.plan.kind === "wifi" ? item.body.plan.pricePerDay : item.body.plan.price)

export function CatalogScreen({ section: sectionId = "paket" }: { readonly section?: CatalogSectionId }) {
  const params = useSearchParams()
  const router = useRouter()
  const section = findCatalogSection(sectionId) ?? catalogSections[0]!
  const allowed = kinds.filter(({ kind }) => section.kinds.includes(kind))
  const wanted = params.get("jenis")
  const kind = isKind(wanted) && section.kinds.includes(wanted) ? wanted : section.kinds[0]!
  const shelf = params.get("di") ?? "japan"
  const [editing, setEditing] = useState<CatalogEntry | "new" | null>(null)
  const result = useAtomValue(catalogAtom)
  const refresh = useAtomRefresh(catalogAtom)
  const staff = Option.getOrUndefined(AsyncResult.value(useAtomValue(staffMeAtom)))
  const mayEdit = staff?.role === "admin" || staff?.role === "content"
  const save = useSetAtom(saveCatalogAtom, { mode: "promiseExit" })
  const [switching, setSwitching] = useState<string | null>(null)
  const catalog = Option.getOrUndefined(AsyncResult.value(result))
  const data = useMemo(() => (catalog ? onSale(catalog.entries.map((entry) => ({ ...entry, active: true }))) : undefined), [catalog])

  const rows = useMemo<ReadonlyArray<Row>>(
    () =>
      catalog && data
        ? catalog.entries.filter((entry) => entry.item.kind === kind && (kind !== "plan" || shelfOf(entry) === shelf)).map((entry) => ({ entry, ...describe(entry.item, data) }))
        : [],
    [catalog, data, kind, shelf],
  )
  const turn = useCallback(
    async (entry: CatalogEntry, name: string) => {
      setSwitching(entryId(entry))
      const exit = await save({ payload: { entry: { ...entry, active: !entry.active }, isNew: false }, ...catalogKey })
      setSwitching(null)
      toast(Exit.isSuccess(exit) ? `${name} ${entry.active ? "dimatikan" : "dinyalakan"}` : messageOf(failureOf(exit)))
    },
    [save],
  )
  const columns = useMemo<ReadonlyArray<DataColumn<Row>>>(
    () => [
      { id: "name", title: "Nama", width: 280, value: (row) => row.name, cell: (row) => <span className="font-semibold">{row.name}</span> },
      { id: "detail", title: "Rincian", width: 260, value: (row) => row.detail },
      ...(kind === "plan" ? [{ id: "price", title: "Harga", width: 170, end: true, value: (row: Row) => amountOf(row.entry.item), cell: (row: Row) => <span className="tnum whitespace-nowrap">{row.price}</span> }] : []),
      {
        id: "state",
        title: "Keadaan",
        width: kind === "campaign" ? 260 : 210,
        value: (row) => stateOf(row.entry).text,
        cell: (row) => {
          const { text, tone } = stateOf(row.entry)
          const status = <Status tone={tone}>{text}</Status>
          if (!mayEdit || fixedKinds.includes(kind)) return status
          return (
            <QuickSwitch label={`${kind === "campaign" ? "Nyalakan" : "Tampilkan"} ${row.name}`} checked={row.entry.active} disabled={switching === entryId(row.entry)} onCheckedChange={() => void turn(row.entry, row.name)}>
              {status}
            </QuickSwitch>
          )
        },
      },
      {
        id: "act",
        title: "Tindakan",
        width: 100,
        end: true,
        fixed: true,
        value: () => "",
        cell: (row) =>
          mayEdit ? (
            <Button size="sm" aria-label={`Ubah ${row.name}`} onClick={() => setEditing(row.entry)}>
              Ubah
            </Button>
          ) : null,
      },
    ],
    [kind, mayEdit, switching, turn],
  )

  const go = (next: Readonly<Record<string, string>>) => {
    const query = new URLSearchParams(next).toString()
    router.replace(query ? `${section.href}?${query}` : section.href, { scroll: false })
  }
  const named = kinds.find((k) => k.kind === kind)!

  if (AsyncResult.isFailure(result) && !catalog) return <Failed onRetry={refresh} what="katalog" />
  if (!catalog || !data) return <Loading />

  const ofKind = catalog.entries.filter(({ item }) => item.kind === kind)
  const [areaKind, areaId] = shelf.split(":")

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">{section.title}</h1>
        {mayEdit && !fixedKinds.includes(kind) ? (
          <Button tone="main" onClick={() => setEditing("new")}>
            Tambah {named.one}
          </Button>
        ) : null}
      </header>
      {allowed.length > 1 ? <Segmented label={`Bagian ${section.title.toLowerCase()}`} value={kind} onValueChange={(next) => go({ jenis: next })} options={allowed.map((k) => ({ value: k.kind, label: k.title }))} /> : null}
      <DataTable
        key={kind === "plan" ? shelf : kind}
        title={named.title}
        note="Tampil di platform beberapa detik setelah disimpan. Pesanan yang sudah ada tidak berubah"
        rows={rows}
        rowId={(row) => entryId(row.entry)}
        columns={columns}
        empty={`Belum ada ${named.one} di sini.`}
        {...(kind === "shop" ? {} : { search: `Cari ${named.one}` })}
        actions={kind === "plan" ? <SelectField compact label="Dijual di" placeholder="Cari tujuan" options={shelvesIn(data)} value={shelf} onValueChange={(next) => next !== "" && go({ di: next })} /> : null}
      />
      {editing ? (
        <CatalogEditor
          key={editing === "new" ? "baru" : entryId(editing)}
          kind={kind}
          entry={editing === "new" ? undefined : editing}
          data={data}
          start={kind === "plan" ? (areaId === undefined ? { at: shelf } : { "plan.kind": areaKind ?? "", "plan.area": areaId }) : {}}
          nextPosition={Math.max(-1, ...ofKind.map(({ position }) => position)) + 1}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}
