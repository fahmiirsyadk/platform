import type { Language } from "@rent/domain"
import { defineRouting } from "next-intl/routing"

const locales = ["id", "en"] as const satisfies ReadonlyArray<Language>

export const otherLanguage: Readonly<Record<Language, Language>> = { id: "en", en: "id" }

export const routing = defineRouting({
  locales,
  defaultLocale: "id",
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
})
