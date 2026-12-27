"use client"

import "./globals.css"
import { Button, Empty } from "@rent/ui/dashboard"

export default function GlobalError({ retry }: { readonly retry: () => void }) {
  return (
    <html lang="id">
      <body className="bg-white text-ink antialiased">
        <title>CMS belum bisa dibuka</title>
        <main className="grid min-h-dvh content-center">
          <Empty title="CMS belum bisa dibuka" action={<Button tone="main" onClick={retry}>Coba lagi</Button>}>
            Ada yang gagal saat menampilkannya. Yang sudah disimpan tidak hilang.
          </Empty>
        </main>
      </body>
    </html>
  )
}
