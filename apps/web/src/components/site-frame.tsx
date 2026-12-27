import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { Logo } from "./logo"
import { SiteFooter } from "./site-footer"
import { SiteHeader } from "./site-header"
import { TopBar } from "./top-bar"

export const SiteFrame = ({ children }: { readonly children: ReactNode }) => {
  const t = useTranslations("chrome.frame")
  return (
    <>
      <a href="#isi" className="fixed top-2 left-2 z-50 -translate-y-20 rounded bg-ink px-5 py-3 font-semibold text-white focus:translate-y-0">
        {t("skip")}
      </a>
      <TopBar />
      <SiteHeader logo={<Logo className="w-33 py-3.5 text-brand max-sm:w-28" />} />
      <main id="isi">{children}</main>
      <SiteFooter />
    </>
  )
}
