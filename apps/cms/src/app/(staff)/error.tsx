"use client"

import { Button, Empty } from "@rent/ui/dashboard"

export default function StaffError({ retry }: { readonly retry: () => void }) {
  return (
    <Empty title="Layar ini belum bisa dibuka" action={<Button tone="main" onClick={retry}>Coba lagi</Button>}>
      Ada yang gagal saat menampilkannya. Yang sudah disimpan tidak hilang.
    </Empty>
  )
}
