"use client"

import { MenuIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { useIdle } from "@/lib/use-idle"
import { useOpened } from "@/lib/use-opened"

const loadMenu = () => import("./mobile-menu")
const MobileMenu = dynamic(loadMenu, { ssr: false })

export function MenuButton() {
  const t = useTranslations("chrome.menuButton")
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const opened = useOpened(open)
  const idle = useIdle()
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (idle && button.current?.checkVisibility()) void loadMenu().then(() => setReady(true))
  }, [idle])

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={t("open")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={() => void loadMenu()}
        onFocus={() => void loadMenu()}
        onClick={() => {
          setOpen(true)
          void import("@/features/search/finder")
        }}
        className="-mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded nav:hidden"
      >
        <MenuIcon aria-hidden="true" className="size-6" strokeWidth={2} absoluteStrokeWidth />
      </button>
      {opened || ready ? <MobileMenu open={open} onOpenChange={setOpen} /> : null}
    </>
  )
}
