"use client"

import { keyClass } from "@rent/ui"
import { SearchIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import dynamic from "next/dynamic"
import { type ReactNode, useEffect, useRef } from "react"
import { AccountButton } from "@/features/account/account"
import { CartButton } from "@/features/cart/cart"
import { finderAtom } from "@/features/search/state"
import { useAtom } from "@/lib/atoms"
import { MegaMenu } from "./mega-menu"
import { MenuButton } from "./menu-button"

const loadFinder = () => import("@/features/search/finder")
const Finder = dynamic(loadFinder, { ssr: false })

export function SiteHeader({ logo }: { readonly logo: ReactNode }) {
  const t = useTranslations("chrome.header")
  const [finder, setFinder] = useAtom(finderAtom)
  const headerRef = useRef<HTMLElement>(null)

  const syncBottom = () => {
    const bottom = headerRef.current?.getBoundingClientRect().bottom
    if (bottom !== undefined) {
      document.documentElement.style.setProperty("--header-bottom", `${Math.round(bottom)}px`)
    }
  }

  useEffect(() => {
    syncBottom()
    window.addEventListener("scroll", syncBottom, { passive: true })
    window.addEventListener("resize", syncBottom, { passive: true })
    const observer = new ResizeObserver(syncBottom)
    if (headerRef.current) observer.observe(headerRef.current)
    return () => {
      window.removeEventListener("scroll", syncBottom)
      window.removeEventListener("resize", syncBottom)
      observer.disconnect()
    }
  }, [])

  return (
    <header ref={headerRef} onPointerEnter={syncBottom} onFocusCapture={syncBottom} style={{ viewTransitionName: "kepala" }} className="sticky top-10 z-30 bg-white max-sm:top-9 max-md:in-data-booking:-z-1">
      <div className="shell flex min-h-18 max-sm:min-h-15 items-center justify-between gap-6 max-nav:gap-2 max-sm:gap-1.5">
        {logo}
        <MegaMenu />
        <div className="flex items-center gap-2 max-nav:ml-auto max-sm:gap-1.5">
          <button type="button" aria-haspopup="dialog" onPointerEnter={() => void loadFinder()} onFocus={() => void loadFinder()} onClick={() => setFinder("open")} aria-label={t("search")} className={keyClass("white", "sm", "relative size-11 px-0! max-sm:size-10 max-sm:min-h-10 before:absolute before:-inset-0.5 max-[359px]:hidden")}>
            <SearchIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
          </button>
          <CartButton />
          <AccountButton />
        </div>
        {finder === "unused" ? null : <Finder />}
        <MenuButton />
      </div>
    </header>
  )
}
