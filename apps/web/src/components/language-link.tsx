"use client"

import { cn } from "@rent/ui"
import { LanguagesIcon } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import type { MouseEvent } from "react"
import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { otherLanguage } from "@/i18n/routing"

export function LanguageLink({ className, onPick }: { readonly className?: string; readonly onPick?: () => void }) {
  const t = useTranslations("chrome.language")
  const language = otherLanguage[useLocale()]
  const path = usePathname()
  const router = useRouter()

  const keepAddress = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    onPick?.()
    const { search, hash } = window.location
    if (!(search || hash)) return
    event.preventDefault()
    router.push(`${path}${search}${hash}`, { locale: language, scroll: false })
  }

  return (
    <Link href={path} locale={language} lang={language} hrefLang={language} scroll={false} onClick={keepAddress} aria-label={t("long")} className={cn("control inline-flex shrink-0 items-center gap-1.5", className)}>
      <LanguagesIcon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} absoluteStrokeWidth />
      <span className="max-lg:hidden">{t("long")}</span>
      <span className="lg:hidden">{t("short")}</span>
    </Link>
  )
}
