import "@fontsource-variable/archivo/standard.css"
import "@fontsource-variable/geist/wght.css"
import "./globals.css"
import type { Metadata } from "next"
import type { ReactNode } from "react"
import { Providers } from "./providers"

export const metadata: Metadata = {
  title: { default: "Staf", template: "%s | Staf Reroute" },
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="id">
      <body className="bg-white text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
