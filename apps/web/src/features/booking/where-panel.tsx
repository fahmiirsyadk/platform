"use client"

import type { ProductKind } from "@rent/domain"
import { DestinationBrowser, useDestinationBrowser } from "@/features/search/destination-browser"
import { PlacesSide } from "@/features/search/places-side"
import { recentAtom } from "@/features/search/state"
import { useAtom, useSetAtom } from "@/lib/atoms"
import { type PanelProps, tripAtom } from "./state"

const focusInput = (input: HTMLInputElement | null) => {
  if (input && !matchMedia("(pointer: coarse)").matches) input.focus({ preventScroll: true })
}

export function WherePanel({ onAnswered }: PanelProps) {
  const [trip, setTrip] = useAtom(tripAtom)
  const remember = useSetAtom(recentAtom)
  const browser = useDestinationBrowser(trip.destination)

  const choose = (slug: string, product: ProductKind = trip.product) => {
    remember(slug)
    setTrip({ ...trip, product, destination: slug, planId: trip.destination === slug && trip.product === product ? trip.planId : null, end: product === "wifi" ? trip.end : null })
    onAnswered("where")
  }

  return (
    <div className="grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_19rem]">
      <DestinationBrowser browser={browser} kind={trip.product} chosen={trip.destination ? [trip.destination] : []} onChoose={choose} inputRef={focusInput} />
      {browser.shown ? <PlacesSide slugs={[browser.shown.slug]} onPick={(kind) => browser.shown && choose(browser.shown.slug, kind)} className="where-preview hidden @2xl:grid" /> : null}
    </div>
  )
}
