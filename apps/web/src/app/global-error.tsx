"use client"

import "./globals.css"
import { Button, Empty } from "@rent/ui"
import { usePathname } from "next/navigation"
import words from "../../messages/crash.json"
import { fonts } from "./fonts"

export default function GlobalError({ retry }: { readonly retry: () => void }) {
  const language = /^\/en(\/|$)/.test(usePathname()) ? "en" : "id"
  const { title, text, retry: again } = words[language]
  return (
    <html lang={language} className={fonts}>
      <body>
        <title>{title}</title>
        <main role="alert" className="shell grid min-h-svh content-center py-20">
          <Empty
            title={title}
            action={
              <Button tone="brand" size="lg" onClick={retry}>
                {again}
              </Button>
            }
          >
            {text}
          </Empty>
        </main>
      </body>
    </html>
  )
}
