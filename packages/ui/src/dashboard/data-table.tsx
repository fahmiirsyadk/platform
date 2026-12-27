"use client"

import { type ColumnDef, type PaginationState, type SortingState, useTable } from "@tanstack/react-table"
import { cn } from "cn"
import { type ReactNode, useMemo, useState } from "react"
import { SearchField } from "./fields.tsx"
import { Panel } from "./panel.tsx"
import { DataGrid, type DataGridFeatures, dataGridFeatures } from "./vendor/reui/data-grid.tsx"
import { DataGridColumnHeader } from "./vendor/reui/data-grid-column-header.tsx"
import { DataGridPagination } from "./vendor/reui/data-grid-pagination.tsx"
import { DataGridScrollArea } from "./vendor/reui/data-grid-scroll-area.tsx"
import { DataGridTable } from "./vendor/reui/data-grid-table.tsx"

export interface DataColumn<Row> {
  readonly id: string
  readonly title: string
  readonly value: (row: Row) => string | number
  readonly cell?: (row: Row) => ReactNode
  readonly width: number
  readonly end?: boolean
  readonly fixed?: boolean
}

export interface DataTableProps<Row> {
  readonly title: string
  readonly note?: ReactNode
  readonly actions?: ReactNode
  readonly rows: ReadonlyArray<Row>
  readonly rowId: (row: Row) => string
  readonly columns: ReadonlyArray<DataColumn<Row>>
  readonly search?: string
  readonly remote?: { readonly query: string; readonly onQueryChange: (query: string) => void }
  readonly empty: string
  readonly first?: { readonly column: string; readonly descending: boolean }
  readonly loading?: boolean
  readonly className?: string
}

const labels = {
  sortAscending: "Urut naik",
  sortDescending: "Urut turun",
  loading: "Memuat",
  rowsPerPage: "Baris per halaman",
  paginationInfo: ({ from, to, count }: { from: number; to: number; count: number }) => `${from} sampai ${to} dari ${count}`,
  previousPage: "Halaman sebelumnya",
  nextPage: "Halaman berikutnya",
  goToPage: (page: number) => `Halaman ${page}`,
}

export function DataTable<Row extends object>({ title, note, actions, rows, rowId, columns, search, remote, empty, first, loading = false, className }: DataTableProps<Row>) {
  const [sorting, setSorting] = useState<SortingState>(first ? [{ id: first.column, desc: first.descending }] : [])
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const [typed, setTyped] = useState("")
  const query = remote ? remote.query : typed
  const searchable = remote === undefined

  const found = useMemo(() => {
    const words = searchable ? typed.trim().toLowerCase() : ""
    return words === "" ? [...rows] : rows.filter((row) => columns.some((column) => String(column.value(row)).toLowerCase().includes(words)))
  }, [rows, columns, typed, searchable])

  const definitions = useMemo<Array<ColumnDef<DataGridFeatures, Row>>>(
    () =>
      columns.map((column) => ({
        id: column.id,
        accessorFn: column.value,
        header: ({ column: header }) =>
          column.fixed ? (
            <span className="sr-only">{column.title}</span>
          ) : (
            <div className={column.end ? "flex justify-end" : undefined}>
              <DataGridColumnHeader title={column.title} column={header} />
            </div>
          ),
        cell: ({ row }) => column.cell?.(row.original) ?? column.value(row.original),
        enableSorting: !column.fixed,
        size: column.width,
        meta: { headerTitle: column.title, headerClassName: cn(column.end && "text-end", column.fixed && "data-pinned:bg-white"), cellClassName: column.end ? "text-end" : "" },
      })),
    [columns],
  )

  const columnPinning = useMemo(() => ({ start: [], end: columns.filter(({ fixed }) => fixed).map(({ id }) => id) }), [columns])
  const lastPage = Math.max(0, Math.ceil(found.length / pagination.pageSize) - 1)
  const page = { ...pagination, pageIndex: Math.min(pagination.pageIndex, lastPage) }
  const table = useTable({
    features: dataGridFeatures,
    columns: definitions,
    data: found,
    getRowId: rowId,
    state: { sorting, pagination: page, columnPinning },
    autoResetPageIndex: false,
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  })

  return (
    <DataGrid table={table} recordCount={found.length} isLoading={loading} emptyMessage={query.trim() === "" ? empty : `Tidak ada yang cocok dengan "${query.trim()}"`} i18n={{ labels }} tableLayout={{ columnsPinnable: true }}>
      <Panel
        title={title}
        note={note}
        flush
        {...(className ? { className } : {})}
        actions={
          <>
            {actions}
            {search ? (
              <SearchField
                label={search}
                value={query}
                onValueChange={(next) => {
                  if (remote) remote.onQueryChange(next)
                  else setTyped(next)
                  setPagination((page) => ({ ...page, pageIndex: 0 }))
                }}
                className="grow basis-72 sm:w-72 sm:grow-0"
              />
            ) : null}
          </>
        }
        footer={found.length > pagination.pageSize || pagination.pageSize !== 10 ? <DataGridPagination sizes={[10, 25, 50]} /> : undefined}
      >
        <DataGridScrollArea>
          <DataGridTable />
        </DataGridScrollArea>
      </Panel>
    </DataGrid>
  )
}
