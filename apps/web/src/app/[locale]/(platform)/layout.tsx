import type { ReactNode } from "react"
import { SiteFrame } from "@/components/site-frame"
import { loadCatalog } from "@/lib/catalog"

export default async function PlatformLayout({ children }: { readonly children: ReactNode }) {
  await loadCatalog()
  return <SiteFrame>{children}</SiteFrame>
}
