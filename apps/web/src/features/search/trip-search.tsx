"use client"

import { findDestination, popularSlugs } from "@rent/catalog"
import { cn, keyClass } from "@rent/ui"
import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox"
import { CheckIcon, MapPinIcon, XIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { Flag } from "@/components/flag"
import { type Local, useLocal } from "@/i18n/local"
import { findDestinations, useDestinationSearch } from "./use-destination-search"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

export const MAX_PLACES = 3

const nameOf = ({ say }: Local, slug: string) => {
  const destination = findDestination(slug)
  return destination ? say(destination).name : slug
}

interface TripSearchProps {
  readonly value: ReadonlyArray<string>
  readonly onValueChange: (slugs: ReadonlyArray<string>) => void
  readonly onSearch: (slugs: ReadonlyArray<string>) => void
  readonly action?: "sun" | "brand"
}

export function TripSearch({ value, onValueChange, onSearch, action = "brand" }: TripSearchProps) {
  const t = useTranslations("search.tripSearch")
  const local = useLocal()
  const [query, setQuery] = useState("")
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const { query: typed, matches: found, pending } = useDestinationSearch(query)
  const matches = found.slice(0, 12)
  const search = () => {
    const top = findDestinations(query)[0]?.destination.slug
    const slugs = value.length > 0 ? value : top ? [top] : []
    if (slugs.length > 0) onSearch(slugs)
    else box?.querySelector("input")?.focus()
  }
  return (
    <Combobox<string>
      multiple
      value={[...value]}
      onValueChange={(next) => onValueChange(Array.isArray(next) ? next.slice(0, MAX_PLACES) : [])}
      query={query}
      onQueryChange={setQuery}
      filter={false}
      maxSelected={MAX_PLACES}
      itemToLabel={(slug) => nameOf(local, slug)}
      autoHighlight
      announcement={(change) => (change.type === "results" ? (change.count === 0 ? t("none") : t("count", { count: change.count })) : change.type === "removed" ? t("removed", { label: change.label }) : null)}
    >
      <div ref={setBox} className="trip-search tone-plain">
        <MapPinIcon aria-hidden="true" className="trip-search-icon" {...line} />
        <div className="min-w-0 flex-1">
          <ComboboxLabel className="field-label">{t("where")}</ComboboxLabel>
          <ComboboxChips className="trip-search-chips">
            <ComboboxValue>
              {(state) =>
                (state.value as Array<string>).map((slug, index) => (
                  <ComboboxChip key={slug} value={slug} className="trip-chip">
                    <Flag code={findDestination(slug)?.code ?? ""} className="w-4.5" />
                    {state.labels[index]}
                    <ComboboxChipRemove aria-label={t("remove", { name: state.labels[index] ?? slug })} className="trip-chip-remove">
                      <XIcon aria-hidden="true" className="size-3.5" {...line} />
                    </ComboboxChipRemove>
                  </ComboboxChip>
                ))
              }
            </ComboboxValue>
            <ComboboxInput
              placeholder={value.length === 0 ? t("typeHint") : value.length < MAX_PLACES ? t("addAnother") : ""}
              className="trip-search-input"
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                if (event.currentTarget.value.trim() === "") {
                  event.preventDefault()
                  search()
                } else if (pending) {
                  event.preventDefault()
                  const top = findDestinations(query)[0]?.destination.slug
                  if (top && !value.includes(top) && value.length < MAX_PLACES) onValueChange([...value, top])
                  if (top) setQuery("")
                }
              }}
            />
          </ComboboxChips>
        </div>
        <button type="button" onClick={search} className={keyClass(action, "md", "shrink-0")}>
          {t("search")}
        </button>
      </div>
      <ComboboxContent anchor={box} sideOffset={8} align="start" className="picker trip-picker tone-plain">
        <ComboboxEmpty className="picker-empty">{t("noMatch")}</ComboboxEmpty>
        {typed ? (
          <ComboboxList aria-label={t("results")} className="picker-list trip-picker-list">
            {matches.map(({ destination, via, guess }) => {
              const alias = via && !(local.language === "en" && via === local.say(destination).name) ? via : undefined
              return <Place key={destination.slug} slug={destination.slug} note={guess ? t("guess") : alias} />
            })}
          </ComboboxList>
        ) : (
          <ComboboxList aria-label={t("where")} className="picker-list">
            <ComboboxGroup>
              <ComboboxGroupLabel className="trip-picker-label">{t("popular")}</ComboboxGroupLabel>
              <div className="trip-picker-list">
                {popularSlugs.map((slug) => (
                  <Place key={slug} slug={slug} />
                ))}
              </div>
            </ComboboxGroup>
          </ComboboxList>
        )}
      </ComboboxContent>
    </Combobox>
  )
}

const Place = ({ slug, note }: { readonly slug: string; readonly note?: string | undefined }) => {
  const { say } = useLocal()
  const destination = findDestination(slug)
  if (!destination) return null
  const name = say(destination).name
  return (
    <ComboboxItem value={slug} label={name} className={cn("picker-item")}>
      <Flag code={destination.code} className="w-6" />
      <span className="min-w-0 flex-1">
        {name}
        {note ? <span className="block text-caption text-ink-soft">{note}</span> : null}
      </span>
      <ComboboxItemIndicator className="picker-check">
        <CheckIcon aria-hidden="true" strokeWidth={2.5} absoluteStrokeWidth />
      </ComboboxItemIndicator>
    </ComboboxItem>
  )
}
