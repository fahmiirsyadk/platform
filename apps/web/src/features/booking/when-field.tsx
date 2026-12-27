import { rentalDays } from "@rent/domain"
import { useTranslations } from "next-intl"
import type { CSSProperties, ReactNode } from "react"
import { useLocal } from "@/i18n/local"

export const DayObject = ({ date }: { readonly date: string | null }) => (
  <span key={date} className="day-object" style={(date ? { "--day": `url(/art/kalender/${Number(date.slice(8))}.webp)` } : {}) as CSSProperties} />
)

export const DayText = ({ date }: { readonly date: string }) => {
  const { formatDate } = useLocal()
  const [weekday, day] = formatDate(date, "day").split(", ")
  return (
    <>
      <span className="day-weekday max-md:hidden">{weekday}, </span>
      {day}
    </>
  )
}

const PlanePill = ({ children }: { readonly children: ReactNode }) => (
  <span className="plane">
    <svg aria-hidden="true" viewBox="0 0 120 60">
      <path d="M3.500 31.200a1.500 1.500 0 0 1 0-2.400C11 23.500 21 20 33 20h70c8.500 0 14 4.600 14 10s-5.500 10-14 10H33c-12 0-22-3.500-29.500-8.800Z" />
      <path d="M80 21.500 53 2.400A7 7 0 0 0 49 1h-4.600a2 2 0 0 0-1.800 2.900L56 22ZM80 38.500 53 57.600a7 7 0 0 1-4 1.400h-4.600a2 2 0 0 1-1.800-2.900L56 38Z" />
      <path d="M27 22.500 16.300 12.300A5 5 0 0 0 12.900 11H9.700a1.800 1.800 0 0 0-1.700 2.400L13 27ZM27 37.500 16.300 47.700a5 5 0 0 1-3.400 1.300H9.700a1.800 1.800 0 0 1-1.700-2.400L13 33Z" />
    </svg>
    <span>{children}</span>
  </span>
)

interface WhenPairProps {
  readonly start: string | null
  readonly end: string | null
}

export const WhenPair = ({ start, end }: WhenPairProps) => {
  const t = useTranslations("booking.whenField")
  return (
    <span className="when-pair">
      <span className="grid">
        <span className="text-caption text-ink-soft">{t("depart")}</span>
        <span className="control truncate">{start ? <DayText date={start} /> : t("pickDate")}</span>
      </span>
      <span className="when-line">
        <svg aria-hidden="true" className="when-dash">
          <line x1="2" y1="2" x2="100%" y2="2" />
        </svg>
        {start && end ? <PlanePill>{t("days", { count: rentalDays(start, end) })}</PlanePill> : null}
      </span>
      <span className="grid">
        <span className="text-caption text-ink-soft">{t("return")}</span>
        <span className="control truncate">{end ? <DayText date={end} /> : "–"}</span>
      </span>
    </span>
  )
}
