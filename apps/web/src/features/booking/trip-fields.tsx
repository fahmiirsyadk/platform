"use client"

import { plansFor } from "@rent/catalog"
import { maxPeople } from "@rent/domain"
import { Crew, Stepper, cn } from "@rent/ui"
import { ChevronDownIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useId, useRef } from "react"
import { type Translate } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { WhenPanel, usePanelsReady } from "./lazy-panels"
import { type Trip, tripAtom } from "./state"
import { DayObject, DayText, WhenPair } from "./when-field"

const moreModems = ({ product, people, destination }: Trip, t: Translate<"booking.trip">): string | null => {
  if (product !== "wifi" || people <= 5) return null
  const ultra = destination !== null && plansFor(destination).some((p) => p.kind === "wifi" && p.tier === "ultra")
  return ultra ? t("moreUltra", { count: Math.ceil(people / 5) }) : t("moreModems", { count: Math.ceil(people / 5) })
}

interface TripFieldsProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export function TripFields({ open, onOpenChange }: TripFieldsProps) {
  const t = useTranslations("booking.trip")
  const [trip, setTrip] = useAtom(tripAtom)
  const { product, start, end, people } = trip
  const id = useId()
  const dated = product !== "esim"
  const box = useRef<HTMLDivElement>(null)
  usePanelsReady({ where: false })
  const done = () => {
    onOpenChange(false)
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest" }))
  }
  return (
    <div>
      <div ref={box} className="trip-fields">
        <div className={cn("trip-row", dated && "trip-row-dated")}>
          {dated ? (
            <button type="button" aria-expanded={open} aria-controls={id} onClick={() => onOpenChange(!open)} className="trip-when">
              <span aria-hidden="true" className="step-mark">
                <DayObject date={start} />
              </span>
              {product === "wifi" ? (
                <WhenPair start={start} end={end} />
              ) : (
                <span className="grid flex-1">
                  <span className="text-caption text-ink-soft">{t("depart")}</span>
                  <span className="control">{start ? <DayText date={start} /> : t("pickDate")}</span>
                </span>
              )}
              <ChevronDownIcon aria-hidden="true" className={cn("size-5 shrink-0 text-ink-soft transition-[rotate] duration-250 ease-stop max-sm:hidden", open && "rotate-180")} strokeWidth={2} absoluteStrokeWidth />
            </button>
          ) : null}
          {dated && open ? (
            <div id={id} className="trip-calendar">
              <WhenPanel onAnswered={done} />
            </div>
          ) : null}
          <div className="trip-who">
            <Crew value={people} mini={dated} />
            <Stepper label={t("who")} unit={t("unit", { count: people })} value={people} max={maxPeople} onValueChange={(next) => setTrip({ ...trip, people: next })} />
          </div>
        </div>
      </div>
      <p aria-live="polite" className="text-small text-ink-soft not-empty:mt-3">
        {moreModems(trip, t)}
      </p>
    </div>
  )
}
