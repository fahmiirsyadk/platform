"use client"

import type { OrderStatus } from "@rent/domain"
import { Button, Notice, Skeleton, Status } from "@rent/ui/dashboard"
import Link from "next/link"
import { statusLabel, statusTone } from "@/lib/labels"

export const OrderLink = ({ code }: { readonly code: string }) => (
  <Link href={`/pesanan/${code}`} className="font-semibold whitespace-nowrap text-brand-ink underline-offset-4 hover:underline">
    {code}
  </Link>
)

export function StatusBadge({ status }: { readonly status: OrderStatus }) {
  return <Status tone={statusTone(status)}>{statusLabel[status]}</Status>
}

export function Loading({ rows = 5 }: { readonly rows?: number }) {
  return (
    <div className="grid gap-3" role="status" aria-label="Memuat daftar">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-11 w-full" />
      ))}
    </div>
  )
}

export function Failed({ onRetry, what }: { readonly onRetry: () => void; readonly what: string }) {
  return (
    <div className="grid gap-3">
      <Notice tone="error">Daftar {what} belum bisa dimuat. Server sedang tidak menjawab.</Notice>
      <div>
        <Button onClick={onRetry}>
          Coba lagi
        </Button>
      </div>
    </div>
  )
}
