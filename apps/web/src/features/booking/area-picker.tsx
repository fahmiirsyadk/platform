"use client"

import { findDestination, pricedSlugs } from "@rent/catalog"
import type { Destination } from "@rent/domain"
import { Button, Headline, Ribbon, Sheet, TextField } from "@rent/ui"
import { ArrowRightIcon, CheckIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { Flag } from "@/components/flag"
import { useDestinationSearch } from "@/features/search/use-destination-search"
import { type Local, useLocal } from "@/i18n/local"
import { type AreaOption, useAreas } from "./use-areas"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

const isCountry = (d: Destination) => d.code !== "EU"

const countriesOf = (slugs: Iterable<string>, home: string, { say, language }: Local): ReadonlyArray<Destination> =>
  [...new Set(slugs)]
    .filter((s) => s !== home)
    .flatMap((s) => findDestination(s) ?? [])
    .filter(isCountry)
    .sort((a, b) => say(a).name.localeCompare(say(b).name, language))

function AreaFinder({ slug, areas, onPick }: { readonly slug: string; readonly areas: ReadonlyArray<AreaOption>; readonly onPick: (id: string) => void }) {
  const t = useTranslations("booking.areaPicker")
  const local = useLocal()
  const { say } = local
  const [query, setQuery] = useState("")
  const [chosen, setChosen] = useState<ReadonlyArray<string>>([])
  const covering = areas.filter((area) => chosen.every((s) => area.slugs.includes(s)))
  const search = useDestinationSearch(query)
  const found = search.query ? new Set(search.matches.map((m) => m.destination.slug)) : null
  const countries = countriesOf(covering.flatMap((a) => a.slugs), slug, local)
    .filter((d) => !chosen.includes(d.slug) && (!found || found.has(d.slug)))
    .sort((a, b) => Number(pricedSlugs.includes(b.slug)) - Number(pricedSlugs.includes(a.slug)))
  const fitting = [...covering].sort((a, b) => a.price - b.price).slice(0, 3)
  return (
    <div className="grid gap-5">
      <TextField label={t("search")} icon={<SearchIcon {...line} />} inputMode="search" enterKeyHint="search" autoComplete="off" placeholder={t("placeholder")} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      {chosen.length > 0 ? (
        <ul aria-label={t("chosenList")} className="flex flex-wrap gap-2">
          {chosen.map((s) => {
            const picked = findDestination(s)
            const name = picked ? say(picked).name : s
            return (
              <li key={s}>
                <button type="button" aria-label={t("remove", { name })} onClick={() => setChosen(chosen.filter((x) => x !== s))} className="finder-chosen control">
                  {name}
                  <XIcon aria-hidden="true" className="size-4" {...line} />
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      <ul aria-label={t("countries")} className="finder-list">
        {countries.map((d) => (
          <li key={d.slug}>
            <button
              type="button"
              onClick={() => {
                setChosen([...chosen, d.slug])
                setQuery("")
              }}
              className="finder-item"
            >
              <Flag code={d.code} className="w-6" />
              {say(d).name}
            </button>
          </li>
        ))}
        {countries.length === 0 ? <li className="col-span-full py-3 text-small text-ink-soft">{found ? t("noCover") : t("allChosen")}</li> : null}
      </ul>
      {chosen.length > 0 ? (
        <div className="grid gap-2" aria-live="polite">
          <p className="text-small font-semibold">{t("covers")}</p>
          {fitting.map((area) => (
            <button key={area.id} type="button" onClick={() => onPick(area.id)} className="finder-result group">
              <span className="min-w-0 flex-1">
                <span className="control block">{area.name}</span>
                <span className="tnum block text-small text-ink-soft">{t("line", { quota: area.quota, price: local.rupiah(area.price), per: area.per })}</span>
              </span>
              <ArrowRightIcon aria-hidden="true" className="size-5 shrink-0 transition-[translate] duration-150 ease-out group-hover:translate-x-1" {...line} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Finder({ slug, areas, open, onOpenChange, onPick }: { readonly slug: string; readonly areas: ReadonlyArray<AreaOption>; readonly open: boolean; readonly onOpenChange: (open: boolean) => void; readonly onPick: (id: string) => void }) {
  const t = useTranslations("booking.areaPicker")
  const { say } = useLocal()
  const home = findDestination(slug)
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("finderTitle", { name: home ? say(home).name : "" })} wide>
      <AreaFinder
        slug={slug}
        areas={areas}
        onPick={(id) => {
          onOpenChange(false)
          onPick(id)
        }}
      />
    </Sheet>
  )
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? "instant" : "smooth", block: "start" })

function useBrowse(slug: string) {
  const { areas, current, note, pick } = useAreas(slug)
  const [finding, setFinding] = useState(false)
  return {
    areas,
    current,
    note,
    pick,
    browse: () => (document.getElementById("cakupan") ? goTo("cakupan") : setFinding(true)),
    finder: <Finder slug={slug} areas={areas} open={finding} onOpenChange={setFinding} onPick={pick} />,
  }
}

export function AreaCorner({ slug }: { readonly slug: string }) {
  const t = useTranslations("booking.areaPicker")
  const { areas, current, browse, finder } = useBrowse(slug)
  if (areas.length === 0 || current) return null
  return (
    <>
      <Button tone="sun" size="sm" onClick={browse}>
        <PlusIcon aria-hidden="true" className="size-4.5" strokeWidth={2.5} absoluteStrokeWidth />
        {t("addCountry")}
      </Button>
      {finder}
    </>
  )
}

export function AreaBar({ slug }: { readonly slug: string }) {
  const t = useTranslations("booking.areaPicker")
  const local = useLocal()
  const { current, note, pick, browse, finder } = useBrowse(slug)
  const [open, setOpen] = useState(false)
  const home = findDestination(slug)
  if (!current) return null
  return (
    <div className="area-bar">
      <div className="min-w-0">
        <p className="control">{t("validIn", { name: current.name })}</p>
        {note ? <p className="text-small">{note}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {current.count > 3 ? (
          <Button tone="white" size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {t("seeCountries")}
          </Button>
        ) : null}
        <Button tone="white" size="sm" onClick={() => pick(null)}>
          {t("homeOnly", { home: home ? local.say(home).name : "" })}
        </Button>
        <Button tone="white" size="sm" onClick={browse}>
          {t("change")}
        </Button>
      </div>
      {finder}
      <Sheet open={open} onOpenChange={setOpen} title={current.name} description={t("sheetDesc")} footer={<Button tone="white" onClick={() => setOpen(false)}>{t("close")}</Button>}>
        <ul className="columns-2 gap-6 text-small sm:columns-3">
          {countriesOf(current.slugs, "", local).map((d) => (
            <li key={d.slug} className="py-1">
              {local.say(d).name}
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}

const flagsOf = (area: AreaOption, slug: string, local: Local): ReadonlyArray<Destination> => {
  const home = findDestination(slug)
  const rest = [...countriesOf(area.slugs, slug, local)].sort((a, b) => Number(pricedSlugs.includes(b.slug)) - Number(pricedSlugs.includes(a.slug)))
  return [...(home && isCountry(home) ? [home] : []), ...rest].slice(0, 3)
}

export function AreaSection({ slug }: { readonly slug: string }) {
  const t = useTranslations("booking.areaPicker")
  const local = useLocal()
  const { areas, current, pick } = useAreas(slug)
  const [finding, setFinding] = useState(false)
  const home = findDestination(slug)
  if (areas.length === 0) return null
  const choose = (id: string) => {
    pick(id)
    goTo("langkah-paket")
  }
  return (
    <section id="cakupan" aria-labelledby="judul-cakupan" className="area-section tone-brand">
      <Ribbon tone="brand" shape="beranda" />
      <div className="shell">
        <Headline id="judul-cakupan" script={t("script")}>
          {t("from", { home: home ? local.say(home).name : "" })}
        </Headline>
        <div className="area-grid mt-8">
          <ul role="list" className="area-list swipe">
          {areas.map((area) => {
            const flags = flagsOf(area, slug, local)
            const here = area.id === current?.id
            return (
              <li key={area.id}>
                <button type="button" aria-pressed={here} onClick={() => choose(area.id)} className="area-card">
                  <span aria-hidden="true" className="area-flags">
                    {flags.map((d) => (
                      <Flag key={d.slug} code={d.code} className="w-9" />
                    ))}
                    {area.count > flags.length ? <span className="control tnum text-small">+{area.count - flags.length}</span> : null}
                  </span>
                  <span className="control text-lead">{area.name}</span>
                  <span className="area-foot">
                    <span className="grid">
                      <span className="text-caption">{area.quota}</span>
                      <span className="tnum font-head-wide">{local.rupiah(area.price)}</span>
                      <span className="text-caption">{area.per}</span>
                    </span>
                    <span aria-hidden="true" className="area-go">
                      {here ? <CheckIcon className="size-5" strokeWidth={2.5} absoluteStrokeWidth /> : <ArrowRightIcon className="size-5" {...line} />}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          </ul>
          {areas.length > 2 ? (
            <button type="button" aria-haspopup="dialog" onClick={() => setFinding(true)} className="area-card area-find">
              <SearchIcon aria-hidden="true" className="size-7 shrink-0" {...line} />
              <span className="control text-lead">{t("findByCountry")}</span>
              <span className="mt-auto text-small max-sm:hidden">{t("findHint")}</span>
            </button>
          ) : null}
        </div>
      </div>
      <Finder slug={slug} areas={areas} open={finding} onOpenChange={setFinding} onPick={choose} />
    </section>
  )
}
