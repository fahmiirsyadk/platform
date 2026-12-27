import { type Quote, rentalRules, returnDeadline } from "@rent/domain"
import { cn } from "@rent/ui"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { SummaryFoot, SummaryHead } from "@/components/summary"
import { useLocal } from "@/i18n/local"

interface TicketProps {
  readonly title: string
  readonly plan: string
  readonly slug: string
  readonly start?: string | null | undefined
  readonly end?: string | null | undefined
  readonly name: string
  readonly pickup: string
  readonly pickupDate?: string | undefined
  readonly pickupTime?: string | undefined
  readonly units: string
  readonly quote: Quote
  readonly stamped?: boolean
  readonly action?: ReactNode
  readonly coupon?: ReactNode
}

const Cell = ({ label, children, wide = false }: { readonly label: string; readonly children: ReactNode; readonly wide?: boolean }) => (
  <div className={cn("min-w-0", wide && "col-span-2")}>
    <dt className="text-caption text-ink-soft">{label}</dt>
    <dd className="leading-snug font-medium break-words">{children}</dd>
  </div>
)

export function Ticket(props: TicketProps) {
  const { title, plan, slug, start, end, name, pickup, pickupDate, pickupTime, units, quote, stamped = false, action, coupon } = props
  const t = useTranslations("order.ticket")
  const { language, rupiah, formatDate } = useLocal()
  return (
    <article aria-label={t("summary")} className="summary tone-brand lift-board">
      <SummaryHead slug={slug} title={title} text={plan} stamp={stamped ? t("paid") : null} />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-6 pt-4 pb-6">
        {start ? <Cell label={t("departs")}>{formatDate(start, "day")}</Cell> : null}
        {end ? <Cell label={t("returns")}>{formatDate(end, "day")}</Cell> : null}
        <Cell label={t("quantity")} wide>
          {units}
        </Cell>
        <Cell label={t("receive")} wide>
          {pickup}
          {pickupDate ? (
            <span className="block text-small font-medium text-ink-soft">
              {pickupTime ? t("startsAt", { date: formatDate(pickupDate, "day"), time: language === "en" ? pickupTime : pickupTime.replace(":", ".") }) : t("starts", { date: formatDate(pickupDate, "day") })}
            </span>
          ) : null}
        </Cell>
        {end ? (
          <Cell label={t("returnBy")} wide>
            {formatDate(returnDeadline(end), "day")}
            <span className="block text-small font-medium text-ink-soft">{t("lateFee", { fee: rupiah(rentalRules.lateFeePerDay) })}</span>
          </Cell>
        ) : null}
        {name ? (
          <Cell label={t("name")} wide>
            {name}
          </Cell>
        ) : null}
      </dl>
      <dl className="tnum mx-6 grid gap-2 border-t border-line py-5">
        {quote.lines.filter(({ code }) => !(coupon && code === "discount")).map(({ code, amount }) => (
          <div key={code} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{code === "rental" ? t("rentalDays", { count: quote.days }) : code === "deposit" && amount === 0 ? t("depositFree") : t(`line.${code}`)}</dt>
            <dd>{amount === 0 && code !== "deposit" ? t("free") : rupiah(amount)}</dd>
          </div>
        ))}
      </dl>
      <SummaryFoot total={quote.total} coupon={coupon}>
        {action}
      </SummaryFoot>
    </article>
  )
}
