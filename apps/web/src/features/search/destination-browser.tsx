"use client"

import { destinations, destinationsIn, findDestination, hasOffer, links, offerFor, popularDestinations, regions } from "@rent/catalog"
import type { Destination, ProductKind } from "@rent/domain"
import { Chips, SearchLine, cn, keyClass } from "@rent/ui"
import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command"
import { CheckIcon, PlusIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type KeyboardEvent, type ReactNode, type Ref, useDeferredValue, useMemo, useState } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { placeOf } from "@/content/places"
import { useLocal } from "@/i18n/local"
import { useAtomValue } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { recentAtom } from "./state"
import { findDestinations, useDestinationSearch, useSettled } from "./use-destination-search"

interface Entry {
  readonly destination: Destination
  readonly via?: string
}

interface Group {
  readonly title: string
  readonly entries: ReadonlyArray<Entry>
}

const priced = (d: Destination) => hasOffer(d.slug)

function Match({ text, query }: { readonly text: string; readonly query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.trim().toLowerCase()) : -1
  if (at < 0) return text
  const end = at + query.trim().length
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent text-inherit underline decoration-brand decoration-3 underline-offset-4">{text.slice(at, end)}</mark>
      {text.slice(end)}
    </>
  )
}

export function useDestinationBrowser(fallback?: string | null) {
  const t = useTranslations("search.browser")
  const { say, language } = useLocal()
  const [query, setQuery] = useState("")
  const [region, setRegion] = useState("semua")
  const [marked, setMarked] = useState<string | null>(null)
  const recent = useAtomValue(recentAtom)
  const search = useDestinationSearch(query)

  const groups: ReadonlyArray<Group> = useMemo(() => {
    const ordered = (list: ReadonlyArray<Destination>) => [...list].sort((a, b) => Number(priced(b)) - Number(priced(a)) || say(a).name.localeCompare(say(b).name, language)).map((destination) => ({ destination }))
    if (search.query) {
      const found = search.matches.slice(0, 40)
      if (found.length === 0) return []
      return [{ title: found[0]?.guess ? t("guess") : found.length === 40 ? t("foundMany") : t("found", { count: found.length }), entries: found }]
    }
    if (region !== "semua") return [{ title: t("destinations", { count: destinationsIn(region).length }), entries: ordered(destinationsIn(region)) }]
    const first = recent.flatMap((slug) => findDestination(slug) ?? [])
    const next = popularDestinations.filter((d) => !first.includes(d))
    const used = new Set([...first, ...next])
    return [
      ...(first.length > 0 ? [{ title: t("lastSeen"), entries: first.map((destination) => ({ destination })) }] : []),
      { title: t("popular"), entries: next.map((destination) => ({ destination })) },
      { title: t("all", { count: destinations.length }), entries: ordered(destinations).filter((e) => !used.has(e.destination)) },
    ]
  }, [search.query, search.matches, region, recent, t, say, language])

  const resting = useSettled(marked, 140)
  const listed = groups.some(({ entries }) => entries.some(({ destination }) => destination.slug === resting))
  const shown = findDestination((listed && resting) || "") ?? findDestination((search.query === "" && fallback) || "") ?? groups[0]?.entries[0]?.destination

  return { query, setQuery, region, setRegion, marked, setMarked, search, groups, shown }
}

type Browser = ReturnType<typeof useDestinationBrowser>

interface DestinationBrowserProps {
  readonly browser: Browser
  readonly kind: ProductKind
  readonly chosen: ReadonlyArray<string>
  readonly onChoose: (slug: string) => void
  readonly multiple?: boolean
  readonly full?: boolean
  readonly placeholder?: string
  readonly chips?: ReactNode
  readonly end?: ReactNode
  readonly inputRef?: Ref<HTMLInputElement>
  readonly onEmptyKey?: (event: KeyboardEvent<HTMLInputElement>) => void
  readonly className?: string
}

export function DestinationBrowser({ browser, kind, chosen, onChoose, multiple = false, full = false, placeholder, chips, end, inputRef, onEmptyKey, className }: DestinationBrowserProps) {
  const t = useTranslations("search.browser")
  const { say, language } = useLocal()
  const { query, setQuery, region, setRegion, setMarked, search, groups } = browser
  const { productName, priceText } = useProductWords()
  const complete = useDeferredValue(true, false)
  const priceOf = (slug: string) => {
    const offer = offerFor(slug, kind)
    return offer === undefined ? null : priceText(offer.from, kind)
  }
  return (
    <Command filter={false} autoHighlight={query !== ""} query={query} onQueryChange={setQuery} onValueChange={(slug) => setMarked(slug)} onAction={(slug) => onChoose(slug)} className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3", className)}>
      <div className="flex items-start gap-3">
        <SearchLine className="min-w-0 flex-1">
          <span className="browser-words">
            {chips}
            <CommandInput
              {...(inputRef ? { ref: inputRef } : {})}
              aria-label={t("searchLabel")}
              placeholder={placeholder ?? t("typeHint")}
              className="search-input"
              onKeyDown={(event) => {
                if (query.trim() === "") {
                  onEmptyKey?.(event)
                  return
                }
                if (event.key !== "Enter" || !search.pending) return
                event.preventDefault()
                const top = findDestinations(query)[0]
                if (top) onChoose(top.destination.slug)
              }}
            />
          </span>
        </SearchLine>
        {end}
      </div>
      <Chips
        scroll
        label={t("region")}
        value={query.trim() ? null : region}
        onValueChange={(next) => {
          setQuery("")
          setRegion(next)
        }}
        options={[{ value: "semua" as const, label: t("allRegions") }, ...regions.map((item) => ({ value: item.id, label: say(item).name }))]}
      />
      <CommandEmpty className="grid content-start justify-items-start gap-3 py-6 not-data-empty:hidden">
        <p>{t("noResult", { query: search.query })}</p>
        <a href={links.whatsapp} className={keyClass("white", "md")}>
          {t("askConsultant")}
        </a>
      </CommandEmpty>
      <CommandList aria-label={t("list")} className="results">
        {(complete ? groups : groups.filter(({ entries }) => entries.length < 40)).map(({ title, entries }, i) => (
          <CommandGroup key={title}>
            <CommandGroupLabel className="results-title flex justify-between gap-4">
              {title}
              {multiple && i === 0 ? <span>{full ? t("maxCount", { count: chosen.length }) : t("priceFrom", { product: productName[kind] })}</span> : null}
            </CommandGroupLabel>
            {entries.map(({ destination, via }) => {
              const { slug, code, products } = destination
              const name = say(destination).name
              const alias = via && !(language === "en" && via === name) ? via : undefined
              const place = placeOf(slug)
              const price = priceOf(slug)
              const picked = chosen.includes(slug)
              return (
                <CommandItem key={slug} value={slug} data-picked={picked || undefined} data-full={(full && !picked) || undefined} className="result">
                  <PlaceIcon slug={slug} code={code} className="-my-1.5 w-13" />
                  <span className="grid min-w-0 flex-1 leading-tight">
                    <span className={cn("md:truncate", picked ? "font-semibold" : "font-medium")}>
                      <Match text={name} query={query} />
                    </span>
                    <span className="text-caption font-normal text-ink-soft md:truncate">
                      {alias ? <Match text={alias} query={query} /> : (place ? say(place).city : <span className={cn(multiple && "max-md:hidden")}>{products.map((k) => productName[k]).join(", ")}</span>)}
                      {multiple ? (
                        <span className="tnum md:hidden">
                          {alias || place ? ", " : ""}
                          <span className="whitespace-nowrap">{price ?? t("askPrice")}</span>
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className={cn("tnum shrink-0 text-right text-small font-semibold", multiple && "max-md:hidden")}>{price ?? t("askPrice")}</span>
                  {multiple ? (
                    <span className="result-mark">
                      {picked ? <CheckIcon aria-hidden="true" strokeWidth={2.5} absoluteStrokeWidth /> : <PlusIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />}
                      {picked ? <span className="sr-only">{t("picked")}</span> : null}
                    </span>
                  ) : null}
                </CommandItem>
              )
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  )
}
