"use client"

import { catalogVersion } from "@rent/catalog"
import Script from "next/script"
import { type ReactNode, useState } from "react"

export function LateCatalog({ version, children }: { readonly version: number; readonly children: ReactNode }) {
  const [ready, setReady] = useState(() => typeof window === "undefined" || catalogVersion() > 0)
  return ready ? children : <Script src={`/katalog/${version}.js`} onReady={() => setReady(true)} onError={() => setReady(true)} />
}
