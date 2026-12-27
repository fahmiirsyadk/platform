"use client"

import { addDays, rentalDays, rentalRules, returnDeadline } from "@rent/domain"
import { Calendar, Chips, keyClass, textLinkClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { useToday } from "@/lib/use-today"
import { type PanelProps, tripAtom } from "./state"

const lengths = [3, 5, 7, 10, 14] as const

export function WhenPanel({ onAnswered }: Partial<PanelProps>) {
  const t = useTranslations("booking.when")
  const { formatDate } = useLocal()
  const [trip, setTrip] = useAtom(tripAtom)
  const [pending, setPending] = useState<string | null>(null)
  const today = useToday() ?? "2026-01-01"
  const min = addDays(today, rentalRules.leadDays)
  const { start, end, product } = trip
  const from = pending ?? start ?? min
  const clear = () => {
    setPending(null)
    setTrip({ ...trip, start: null, end: null })
  }
  const actions = (
    <div className="when-actions">
      {start || pending ? (
        <button type="button" onClick={clear} className={textLinkClass("px-2 text-small")}>
          {t("clear")}
        </button>
      ) : null}
      {onAnswered ? (
        <button type="button" disabled={!start || (product === "wifi" && !end)} onClick={() => onAnswered("when")} className={keyClass("brand", "sm")}>
          {t("done")}
        </button>
      ) : null}
    </div>
  )

  if (product === "sim") {
    return (
      <div className="when">
        <Calendar key={`${today}-${start}`} mode="single" min={min} today={today} value={start} onValueChange={(date) => setTrip({ ...trip, start: date, end: null })} />
        <div className="when-foot">
          <p aria-live="polite" className="text-small text-ink-soft">
            {start ? t("simDeparts", { date: formatDate(start) }) : t("simLead", { days: rentalRules.leadDays })}
          </p>
          {actions}
        </div>
      </div>
    )
  }
  return (
    <div className="when">
      <Calendar
        key={`${today}-${start}-${end}`}
        mode="range"
        min={min}
        today={today}
        minDays={rentalRules.minDays}
        maxDays={rentalRules.maxDays}
        value={start && end ? [start, end] : null}
        onPending={setPending}
        onValueChange={(range) => {
          if (!range) return
          setPending(null)
          setTrip({ ...trip, start: range[0], end: range[1] })
        }}
      />
      <div className="when-foot">
        <div aria-live="polite" className="when-summary">
          {pending ? (
            <p>
              <strong className="control">{formatDate(pending, "short")}</strong> <ArrowRightIcon aria-hidden="true" className="inline size-4" strokeWidth={2} absoluteStrokeWidth /> {t("pickReturn")}
            </p>
          ) : start && end ? (
            <>
              <p className="flex items-center gap-2">
                <strong className="control">{formatDate(start, "short")}</strong>
                <ArrowRightIcon aria-label={t("to")} className="size-4" strokeWidth={2} absoluteStrokeWidth />
                <strong className="control">{formatDate(end, "short")}</strong>
                <span className="when-days">{t("days", { count: rentalDays(start, end) })}</span>
              </p>
              <p className="text-small text-ink-soft">{t("returnBy", { date: formatDate(returnDeadline(end), "short") })}</p>
            </>
          ) : (
            <p className="text-small text-ink-soft">
              {t("hint", { lead: rentalRules.leadDays, min: rentalRules.minDays })}
            </p>
          )}
        </div>
        <div className="when-quick">
          <span className="text-small text-ink-soft">{t("quick")}</span>
          <Chips
            label={t("length")}
            value={!pending && start && end ? `${rentalDays(start, end)}` : null}
            onValueChange={(value) => {
              setPending(null)
              setTrip({ ...trip, start: from, end: addDays(from, Number(value) - 1) })
            }}
            options={lengths.map((days) => ({ value: `${days}`, label: t("days", { count: days }) }))}
          />
        </div>
        {actions}
      </div>
    </div>
  )
}
