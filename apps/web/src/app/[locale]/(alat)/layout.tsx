import type { ReactNode } from "react"

export default function ToolLayout({ children }: { readonly children: ReactNode }) {
  return <main>{children}</main>
}
