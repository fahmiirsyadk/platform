"use client"

import { findDestination } from "@rent/catalog"
import { type GuideMood, MascotGuide, useRising } from "@rent/ui"
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ui-sdk/react/dialog"
import { XIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type KeyboardEvent, useRef, useState } from "react"
import { Flag } from "@/components/flag"
import { tripAtom } from "@/features/booking/state"
import { useLocal } from "@/i18n/local"
import { useAtom, useAtomValue, useSetAtom } from "@/lib/atoms"
import { DestinationBrowser, useDestinationBrowser } from "./destination-browser"
import { PlacesSide } from "./places-side"
import { finderAtom, recentAtom } from "./state"
import { useChooseProduct } from "./trip-finder"
import { MAX_PLACES } from "./trip-search"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

const hints = ["whereTo", "addAnother", "addOne"] as const

function Board({ onDone }: { readonly onDone: () => void }) {
  const t = useTranslations("search.finder")
  const { say } = useLocal()
  const [slugs, setSlugs] = useState<ReadonlyArray<string>>([])
  const input = useRef<HTMLInputElement>(null)
  const { product } = useAtomValue(tripAtom)
  const remember = useSetAtom(recentAtom)
  const browser = useDestinationBrowser()
  const go = useChooseProduct(onDone)

  const last = slugs.at(-1)
  const typed = browser.query.trim()
  const mood: GuideMood = typed !== "" ? (browser.search.query !== "" && browser.search.matches.length === 0 ? "lost" : "typing") : last ? "picked" : "idle"

  const toggle = (slug: string) => {
    if (slugs.includes(slug)) setSlugs(slugs.filter((other) => other !== slug))
    else if (slugs.length < MAX_PLACES) setSlugs([...slugs, slug])
    else return
    browser.setQuery("")
    if (matchMedia("(pointer: coarse)").matches) input.current?.blur()
  }

  const onEmptyKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (slugs.length === 0) return
    if (event.key === "Backspace") setSlugs(slugs.slice(0, -1))
    if (event.key === "Enter" && (browser.marked === null || slugs.includes(browser.marked))) {
      event.preventDefault()
      event.currentTarget.closest(".seek-board")?.querySelector<HTMLElement>(".places-ways button")?.focus()
    }
  }

  const places = slugs.length > 0 ? slugs : browser.shown ? [browser.shown.slug] : []
  const hint = hints[slugs.length]

  return (
    <>
      <MascotGuide mood={mood} gaze={Math.min(typed.length / 26 + slugs.length * 0.25, 1)} sign={last ? <Flag code={findDestination(last)?.code ?? ""} className="w-9" /> : null} signKey={last} className="seek-guide" />
      <div className="seek-board" data-chosen={slugs.length > 0 || undefined}>
        <DestinationBrowser
          multiple
          browser={browser}
          kind={product}
          chosen={slugs}
          full={slugs.length === MAX_PLACES}
          onChoose={toggle}
          onEmptyKey={onEmptyKey}
          inputRef={input}
          placeholder={hint ? t(hint) : ""}
          className="seek-list"
          chips={slugs.map((slug) => {
            const destination = findDestination(slug)
            const name = destination ? say(destination).name : slug
            return (
              <span key={slug} className="trip-chip">
                <Flag code={destination?.code ?? ""} className="w-4.5" />
                <span className="max-md:sr-only">{name}</span>
                <button type="button" aria-label={t("remove", { name })} onClick={() => setSlugs(slugs.filter((other) => other !== slug))} className="trip-chip-remove">
                  <XIcon aria-hidden="true" className="size-3.5" {...line} />
                </button>
              </span>
            )
          })}
          end={
            <DialogClose className="key key-white mt-1.5 size-11 shrink-0" aria-label={t("close")}>
              <XIcon aria-hidden="true" className="size-5" {...line} />
            </DialogClose>
          }
        />
        <PlacesSide
          slugs={places}
          onPick={(kind, cover) => {
            for (const slug of places.toReversed()) remember(slug)
            go(kind, cover)
          }}
          className="seek-side"
        />
      </div>
    </>
  )
}

export default function Finder() {
  const t = useTranslations("search.finder")
  const [state, setState] = useAtom(finderAtom)
  const shown = useRising(state === "open")
  const close = () => setState("closed")
  return (
    <Dialog open={shown} onOpenChange={(next) => setState(next ? "open" : "closed")}>
      <DialogBackdrop className="seek-scrim" />
      <DialogContent className="seek" initialFocus={() => document.querySelector<HTMLElement>(matchMedia("(pointer: coarse)").matches ? ".seek" : ".seek .search-input")}>
        <DialogTitle className="sr-only">{t("whereTo")}</DialogTitle>
        <Board onDone={close} />
      </DialogContent>
    </Dialog>
  )
}
