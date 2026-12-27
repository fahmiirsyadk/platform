"use client"

import { publishCatalog } from "@rent/catalog"
import { onSale } from "@rent/domain"
import { Button, Empty, Skeleton } from "@rent/ui/dashboard"
import { Exit, Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { useEffect } from "react"
import { useAccount, staffMeAtom } from "@/features/session"
import { Shell } from "@/features/shell"
import { catalogAtom, signOutAtom, signedKey } from "@/lib/api"
import { useAtomRefresh, useAtomValue, useSetAtom } from "@/lib/atoms"

export default function StaffLayout({ children }: { readonly children: ReactNode }) {
  const account = useAccount()
  const router = useRouter()
  useEffect(() => {
    if (account === null) router.replace("/masuk")
  }, [account, router])
  if (!account) return <Waiting />
  return <StaffGate>{children}</StaffGate>
}

function Waiting() {
  return (
    <div className="grid min-h-dvh content-center gap-3 p-8" role="status" aria-label="Memuat">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
    </div>
  )
}

function CatalogGate({ children }: { readonly children: ReactNode }) {
  const result = useAtomValue(catalogAtom)
  const catalog = Option.getOrUndefined(AsyncResult.value(result))
  if (!catalog && !AsyncResult.isFailure(result)) return <Waiting />
  if (catalog) publishCatalog({ version: catalog.version, data: onSale(catalog.entries.map((entry) => ({ ...entry, active: true }))) })
  return children
}

function StaffGate({ children }: { readonly children: ReactNode }) {
  const result = useAtomValue(staffMeAtom)
  const refresh = useAtomRefresh(staffMeAtom)
  const router = useRouter()
  const signOut = useSetAtom(signOutAtom, { mode: "promiseExit" })
  const staff = Option.getOrUndefined(AsyncResult.value(result))
  if (AsyncResult.isFailure(result)) {
    return (
      <div className="grid min-h-dvh content-center">
        <Empty title="Staf belum bisa dibuka" action={<Button tone="main" onClick={refresh}>Coba lagi</Button>}>
          Server sedang tidak menjawab. Coba lagi sebentar.
        </Empty>
      </div>
    )
  }
  if (staff === undefined) return <Waiting />
  if (staff === null) {
    return (
      <div className="grid min-h-dvh content-center">
        <Empty
          title="Alamat ini belum terdaftar sebagai staf"
          action={
            <Button
              onClick={async () => {
                const exit = await signOut(signedKey)
                if (Exit.isSuccess(exit)) router.replace("/masuk")
              }}
            >
              Keluar
            </Button>
          }
        >
          Masuk dengan alamat lain, atau minta admin mendaftarkan alamat ini.
        </Empty>
      </div>
    )
  }
  return (
    <CatalogGate>
      <Shell staff={staff}>{children}</Shell>
    </CatalogGate>
  )
}
