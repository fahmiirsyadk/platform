import { type Language, spoken } from "@rent/domain"
import { formatDate, rupiah } from "@rent/ui"
import { type Messages, type NamespaceKeys, type NestedKeyOf, useLocale, type useTranslations } from "next-intl"

const tag = { id: "id-ID", en: "en-GB" } as const

const make = (language: Language) => {
  const all = new Intl.ListFormat(tag[language], { type: "conjunction" })
  const either = new Intl.ListFormat(tag[language], { type: "disjunction" })
  return {
    language,
    rupiah: (amount: number): string => rupiah(amount, language),
    formatDate: (iso: string, style?: "long" | "short" | "day"): string => formatDate(iso, style, language),
    listAll: (items: ReadonlyArray<string>): string => all.format(items),
    listEither: (items: ReadonlyArray<string>): string => either.format(items),
    say: <T extends { readonly en?: object | undefined }>(item: T): T => spoken(item, language),
  }
}

const locals = { id: make("id"), en: make("en") }

export type Local = ReturnType<typeof make>

export const localFor = (language: Language): Local => locals[language]

export const useLocal = (): Local => localFor(useLocale())

export type Translate<N extends NamespaceKeys<Messages, NestedKeyOf<Messages>>> = ReturnType<typeof useTranslations<N>>

export function perLanguage<T, A>(make: (t: T, local: Local) => A): (t: T, local: Local) => A {
  const made = new Map<Language, A>()
  return (t, local) => {
    const known = made.get(local.language)
    if (known) return known
    const next = make(t, local)
    made.set(local.language, next)
    return next
  }
}
